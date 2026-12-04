import { addStatus, clearStatus } from "@/shared/stores/status.store"
import { beginSave, endSave } from "@/shared/stores/save.store"
import { t } from "@/shared/i18n"

import type { PhotoMetadata } from "@/features/media"
import { normalizeFolderColor } from "../constants/sorter.constants"
import type { ProjectState, SortFolder, SortedMapping, MoveMode, SortOperation } from "../types/sorter.types"
import type { CollectionSnapshot } from "../utils/catalog-collections.utils"

// Dot-prefixed so file managers hide it by default.
const DB_FILENAME = ".nata-sort-db.json"
// Earlier database filenames (newest first). Read as a fallback so users who sorted
// under an old name keep their project state; the next write re-saves it under DB_FILENAME.
const LEGACY_DB_FILENAMES = ["nata-sort-db.json", "nata-photo-db.json", "photo-sorter-db.json"]
// Bumped to 2.0: sortedPhotos is now keyed by file name (not array index) and
// SortOperation is a slim, handle-free record. Older 1.0 databases are not
// compatible and will start fresh (with a visible warning).
export const DB_VERSION = "2.0"

const MAX_OPERATIONS = 50
// A database written by a NEWER major version is never replaced: an older NATA (a cached PWA) must not
// destroy what a newer one saved.
const DB_MAJOR = Number.parseInt(DB_VERSION, 10)

// The database file lives inside the user's chosen folder, so it is untrusted
// input: it may be corrupt, or crafted by whoever can write to that folder.
// These guard against prototype pollution and unbounded-memory when the file
// is read back in.
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"])
const MAX_SORTED_ENTRIES = 100_000
const MAX_METADATA_ENTRIES = 100_000
const MAX_FOLDERS = 1_000
const MAX_COLLECTION_FILES = 100_000

// ============================================================
// PROJECT DATABASE SERVICE
// Auto-create & auto-update JSON database in project folder
// ============================================================

export interface CompleteProjectState extends ProjectState {
  operations: SortOperation[]
  /** Cached, per-file metadata so it isn't re-extracted on every reload. */
  metadataCache?: Record<string, PhotoMetadata>
  /** What NATA last wrote for each folder's collection in the shared catalog, by folder id. */
  collectionSnapshots?: Record<string, CollectionSnapshot>
  stats: {
    totalPhotos: number
    sortedCount: number
    successOperations: number
    failedOperations: number
  }
}

// ------------------------------------------------------------
// Write serialization
// Every mutation is a read-modify-write of the same JSON file. Running them
// concurrently (e.g. holding down a shortcut key) interleaves reads and writes
// and silently drops updates. Funnel all writes through a single promise chain
// so they execute strictly one at a time.
// ------------------------------------------------------------
let writeChain: Promise<unknown> = Promise.resolve()

// A folder whose database must not be written this session (newer version, or an unusable file that
// could not be backed up). Sorting still works in memory; nothing is saved to this file.
let readOnlyFor: FileSystemDirectoryHandle | null = null

// When NATA last read or wrote each project's database file (its `lastModified`), to tell a change made outside NATA
// (another app, a text editor, Claude Code without the tab) from NATA's own writes.
const seenModified = new WeakMap<FileSystemDirectoryHandle, number>()

// While the "Project changed outside NATA" banner is up, nothing is saved on its own (the metadata cache and the
// folder-collection snapshots); only what the user does is written.
let holdAutosave = false

/**
 * Remembers the database file's current modification time as "known to NATA".
 * @param dirHandle Handle of the opened project folder.
 */
const noteDbSeen = async (dirHandle: FileSystemDirectoryHandle): Promise<void> => {
  try {
    seenModified.set(dirHandle, (await (await dirHandle.getFileHandle(DB_FILENAME)).getFile()).lastModified)
  } catch {
    // No file under the current name (yet): nothing to compare against.
  }
}

/**
 * Whether the database file was changed by someone other than NATA since NATA last read or wrote it.
 * @param dirHandle Handle of the opened project folder.
 * @returns True when its modification time differs from the last one NATA knows.
 */
export const dbChangedOutside = async (dirHandle: FileSystemDirectoryHandle): Promise<boolean> => {
  const known = seenModified.get(dirHandle)
  if (known === undefined) return false
  try {
    return (await (await dirHandle.getFileHandle(DB_FILENAME)).getFile()).lastModified !== known
  } catch {
    return false
  }
}

/**
 * "Keep mine": the file on disk is no longer news, the next write replaces it.
 * @param dirHandle Handle of the opened project folder.
 */
export const acceptDbOnDisk = noteDbSeen

/**
 * Pauses or resumes the saves NATA does on its own while the external-change banner is shown.
 * @param hold True to pause.
 */
export const holdDbAutosave = (hold: boolean): void => {
  holdAutosave = hold
}

const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
  const run = writeChain.then(task, task)
  // Keep the chain alive even if a task rejects.
  writeChain = run.then(
    () => undefined,
    () => undefined
  )
  return run
}

/**
 * Initialize or load project database.
 * - If the DB exists and is valid: load and return it.
 * - Otherwise: create a fresh database file.
 * @param dirHandle Handle of the opened project folder.
 * @returns The loaded or freshly created project state.
 */
export const initProjectDatabase = async (dirHandle: FileSystemDirectoryHandle): Promise<CompleteProjectState> =>
  enqueue(async () => {
    readOnlyFor = null
    const existing = await loadProjectState(dirHandle)
    if (existing && existing !== NEWER && existing !== NOT_BACKED_UP) {
      await noteDbSeen(dirHandle)
      return existing
    }

    const freshState: CompleteProjectState = {
      version: DB_VERSION,
      folders: [],
      sortedPhotos: {},
      moveMode: "copy",
      currentIndex: 0,
      operations: [],
      metadataCache: {},
      stats: {
        totalPhotos: 0,
        sortedCount: 0,
        successOperations: 0,
        failedOperations: 0
      },
      timestamp: Date.now()
    }

    if (existing === NEWER || existing === NOT_BACKED_UP) {
      // Keep the file untouched and work from memory; say so once.
      readOnlyFor = dirHandle
      addStatus({
        type: "success",
        message: t(existing === NEWER ? "toast.dbNewer" : "toast.dbNotBackedUp"),
        icon: "folder"
      })
      return freshState
    }

    await writeDatabaseFile(dirHandle, freshState)
    addStatus({
      type: "success",
      message: t("toast.dbCreated"),
      icon: "db"
    })
    return freshState
  })

/**
 * Shared read-modify-write for every DB mutation. Loads the current state,
 * applies `patch`, and persists it — all inside the single write queue.
 * `timestamp` is refreshed automatically. On failure it always logs, and when
 * `errorMessage` is provided it surfaces a status toast (and clears the loading
 * toast); omitting `errorMessage` means "fail silently" — used by the debounced
 * metadata-cache write so a transient error never spams the user.
 * @param dirHandle Handle of the opened project folder.
 * @param patch Receives the current state and returns the next one.
 * @param errorMessage Toast text shown if the write fails.
 * @returns Resolves when the write has finished.
 */
const mutateDatabase = async (
  dirHandle: FileSystemDirectoryHandle,
  patch: (current: CompleteProjectState) => Partial<CompleteProjectState>,
  errorMessage?: string
): Promise<void> => {
  if (readOnlyFor === dirHandle) return // see `readOnlyFor`: nothing is saved to this folder
  if (holdAutosave && !errorMessage) return // see `holdAutosave`
  // Only writes the user can see count as "saving"; the silent metadata cache write doesn't.
  if (errorMessage) beginSave()
  return enqueue(async () => {
    try {
      const current = await loadProjectState(dirHandle)
      if (!current || current === NEWER || current === NOT_BACKED_UP) return
      await writeDatabaseFile(dirHandle, {
        ...current,
        ...patch(current),
        timestamp: Date.now()
      })
    } catch (err) {
      if (errorMessage) {
        addStatus({ type: "error", message: errorMessage, icon: "db" })
      }
      console.error("[DB] update failed:", err)
    } finally {
      if (errorMessage) clearStatus()
    }
  }).finally(() => {
    if (errorMessage) endSave()
  })
}

/**
 * Update database after one or more sort operations. Pass no `operations` to
 * persist a mapping-only change (e.g. undo) without logging a sort.
 * @param dirHandle Handle of the opened project folder.
 * @param update What changed: mapping patches, removed keys, the current index and the operations to log.
 * @returns Resolves when the write has finished.
 */
export const updateDatabaseAfterOperation = async (
  dirHandle: FileSystemDirectoryHandle,
  update: {
    /** Mappings to set/overwrite (photoKey -> folderId). */
    sortedPatch?: SortedMapping
    /** Mapping keys to remove (undo / delete). */
    removedKeys?: string[]
    currentIndex: number
    /** Sort actions to append to the log; omit for mapping-only changes (undo). */
    operations?: SortOperation[]
    totalPhotos: number
  }
): Promise<void> =>
  mutateDatabase(
    dirHandle,
    current => {
      // Merge the delta into the CURRENT (serialized) map rather than overwriting
      // it wholesale, so overlapping writers can't clobber each other's mappings.
      const sortedPhotos = { ...current.sortedPhotos, ...(update.sortedPatch ?? {}) }
      for (const k of update.removedKeys ?? []) delete sortedPhotos[k]
      const operations = [...current.operations, ...(update.operations ?? [])].slice(-MAX_OPERATIONS)
      const successOps = operations.filter(o => o.success).length
      return {
        sortedPhotos,
        currentIndex: update.currentIndex,
        operations,
        stats: {
          totalPhotos: update.totalPhotos,
          sortedCount: Object.keys(sortedPhotos).length,
          successOperations: successOps,
          failedOperations: operations.length - successOps
        }
      }
    },
    t("toast.dbSaveFailed")
  )

/**
 * Update database after folder change (add/remove).
 * @param dirHandle Handle of the opened project folder.
 * @param folders Current sort folders.
 * @returns Resolves when the write has finished.
 */
export const updateDatabaseFolders = async (
  dirHandle: FileSystemDirectoryHandle,
  folders: SortFolder[]
): Promise<void> =>
  mutateDatabase(
    dirHandle,
    () => ({
      folders: folders.map(f => ({
        id: f.id,
        name: f.name,
        shortcut: f.shortcut,
        color: f.color,
        createdAt: f.createdAt
      }))
    }),
    t("toast.dbFoldersFailed")
  )

/**
 * Update database after mode change.
 * @param dirHandle Handle of the opened project folder.
 * @param moveMode The new copy/cut mode.
 * @returns Resolves when the write has finished.
 */
export const updateDatabaseMode = async (
  dirHandle: FileSystemDirectoryHandle,
  moveMode: MoveMode
): Promise<void> => mutateDatabase(dirHandle, () => ({ moveMode }), t("toast.dbModeFailed"))

/**
 * Persist the lazily-extracted metadata cache (debounced by the caller).
 * @param dirHandle Handle of the opened project folder.
 * @param metadataCache Metadata keyed by file name.
 * @returns Resolves when the write has finished.
 */
export const updateDatabaseMetadata = async (
  dirHandle: FileSystemDirectoryHandle,
  metadataCache: Record<string, PhotoMetadata>
): Promise<void> => mutateDatabase(dirHandle, () => ({ metadataCache }))

/**
 * Persist what NATA last wrote for the folder collections in the shared catalog.
 * @param dirHandle Handle of the opened project folder.
 * @param collectionSnapshots By folder id.
 * @returns Resolves when the write has finished.
 */
export const updateDatabaseCollections = async (
  dirHandle: FileSystemDirectoryHandle,
  collectionSnapshots: Record<string, CollectionSnapshot>
): Promise<void> => mutateDatabase(dirHandle, () => ({ collectionSnapshots }))

// ============================================================
// INTERNAL HELPERS
// ============================================================

const isValidState = (state: unknown): state is CompleteProjectState => {
  if (!state || typeof state !== "object") return false
  const s = state as Record<string, unknown>
  return (
    typeof s.version === "string" &&
    Array.isArray(s.folders) &&
    typeof s.sortedPhotos === "object" &&
    s.sortedPhotos !== null &&
    Array.isArray(s.operations)
  )
}

/**
 * Copy a plain string-keyed record into a fresh null-prototype object, dropping
 * prototype-polluting keys and any value that fails `valueOk`, capped at `max`
 * entries.
 * @param input Untrusted value to copy from.
 * @param valueOk Type guard every kept value must pass.
 * @param max Maximum number of entries to keep.
 * @returns A null-prototype record of the valid entries.
 */
const safeRecord = <T>(input: unknown, valueOk: (v: unknown) => v is T, max: number): Record<string, T> => {
  const out: Record<string, T> = Object.create(null)
  if (!input || typeof input !== "object") return out
  let n = 0
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (DANGEROUS_KEYS.has(k)) continue
    if (!valueOk(v)) continue
    out[k] = v
    if (++n >= max) break
  }
  return out
}

/**
 * A folder name from the database must not feed a path or a huge string to the folder code: one name, no separators
 * or control characters.
 * @param name The name as stored.
 * @returns Whether it is usable.
 */
const isPlausibleFolderName = (name: string): boolean =>
  name.length > 0 &&
  name.length <= 255 &&
  name !== "." &&
  name !== ".." &&
  ![...name].some(c => c === "/" || c === "\\" || c.charCodeAt(0) < 0x20)

/**
 * Normalize a validated-but-untrusted project state: strip pollution vectors,
 * bound every collection, and coerce scalar fields to safe defaults. Runs on
 * every load so nothing downstream has to re-check the file's contents.
 * @param s State that already passed the shape check.
 * @returns A bounded, pollution-free copy of the state.
 */
const sanitizeState = (s: CompleteProjectState): CompleteProjectState => ({
  ...s,
  folders: (Array.isArray(s.folders) ? s.folders : [])
    .filter(
      f =>
        !!f &&
        typeof f === "object" &&
        typeof (f as { id?: unknown }).id === "string" &&
        typeof (f as { name?: unknown }).name === "string" &&
        isPlausibleFolderName((f as { name: string }).name)
    )
    .slice(0, MAX_FOLDERS)
    .map(f => ({ ...f, color: normalizeFolderColor(f.color) })),
  sortedPhotos: safeRecord(s.sortedPhotos, (v): v is string => typeof v === "string", MAX_SORTED_ENTRIES),
  operations: (Array.isArray(s.operations) ? s.operations : []).slice(-MAX_OPERATIONS),
  metadataCache: safeRecord(
    s.metadataCache,
    (v): v is PhotoMetadata => !!v && typeof v === "object",
    MAX_METADATA_ENTRIES
  ),
  collectionSnapshots: safeRecord(
    s.collectionSnapshots,
    (v): v is CollectionSnapshot =>
      !!v &&
      typeof v === "object" &&
      typeof (v as CollectionSnapshot).name === "string" &&
      Array.isArray((v as CollectionSnapshot).fileIds) &&
      (v as CollectionSnapshot).fileIds.length <= MAX_COLLECTION_FILES &&
      (v as CollectionSnapshot).fileIds.every(id => typeof id === "string"),
    MAX_FOLDERS
  ),
  moveMode: s.moveMode === "cut" ? "cut" : "copy",
  currentIndex: Number.isFinite(s.currentIndex) && s.currentIndex >= 0 ? Math.floor(s.currentIndex) : 0
})

/** `loadProjectState` found a database from a newer major version: it must not be replaced. */
const NEWER = Symbol("newer")
/** `loadProjectState` found an unusable database but could not copy it aside: it must not be replaced. */
const NOT_BACKED_UP = Symbol("not-backed-up")

/**
 * A state file the app cannot use is the user's data, and the fresh database that follows would
 * overwrite it. Copy it aside under a unique name first (best effort, never throws).
 * @param dirHandle Handle of the opened project folder.
 * @param content The unreadable file's text.
 * @returns The backup's file name, or `null` if it could not be written.
 */
const keepUnreadableDatabase = async (
  dirHandle: FileSystemDirectoryHandle,
  content: string
): Promise<string | null> => {
  const name = `.nata-sort-db.unreadable-${new Date().toISOString().replace(/[:.]/g, "-")}.json`
  try {
    const writable = await (await dirHandle.getFileHandle(name, { create: true })).createWritable()
    await writable.write(content)
    await writable.close()
    addStatus({ type: "success", message: t("toast.dbKept", { name }), icon: "db" })
    return name
  } catch (err) {
    console.error("[DB] Could not keep a copy of the unreadable file:", err)
    return null
  }
}

/**
 * Load project state from database file. Returns null (and warns the user) for
 * a missing, corrupt, or older-version file — never throws. An unusable file is copied aside
 * (`keepUnreadableDatabase`) before the caller starts a fresh database over it; if that copy fails, or
 * the file is from a newer major version, it returns a sentinel and the file must not be replaced.
 * @param dirHandle Handle of the opened project folder.
 * @returns The saved state, `null` if it is missing or unusable, or `NEWER` / `NOT_BACKED_UP`.
 */
const loadProjectState = async (
  dirHandle: FileSystemDirectoryHandle
): Promise<CompleteProjectState | null | typeof NEWER | typeof NOT_BACKED_UP> => {
  let content: string | null = null
  for (const name of [DB_FILENAME, ...LEGACY_DB_FILENAMES]) {
    try {
      content = await (await (await dirHandle.getFileHandle(name)).getFile()).text()
      break
    } catch {
      // Not found under this name — try the next. Absent all, it's a first open.
    }
  }
  if (content === null) return null

  let parsed: unknown
  try {
    parsed = JSON.parse(content)
  } catch (err) {
    addStatus({
      type: "error",
      message: t("toast.dbCorrupt"),
      icon: "db"
    })
    console.error("[DB] Corrupt JSON, ignoring:", err)
    return (await keepUnreadableDatabase(dirHandle, content)) ? null : NOT_BACKED_UP
  }

  if (!isValidState(parsed)) {
    addStatus({
      type: "error",
      message: t("toast.dbInvalid"),
      icon: "db"
    })
    console.warn("[DB] Invalid state shape, ignoring")
    return (await keepUnreadableDatabase(dirHandle, content)) ? null : NOT_BACKED_UP
  }

  if (Number.parseInt(parsed.version, 10) > DB_MAJOR) {
    console.warn(`[DB] Database ${parsed.version} is newer than ${DB_VERSION}, leaving it untouched`)
    return NEWER
  }

  if (parsed.version !== DB_VERSION) {
    addStatus({
      type: "error",
      message: t("toast.dbIncompatible", { version: String(parsed.version) }),
      icon: "db"
    })
    console.warn(`[DB] Version mismatch (${parsed.version} != ${DB_VERSION}), resetting`)
    return (await keepUnreadableDatabase(dirHandle, content)) ? null : NOT_BACKED_UP
  }

  return sanitizeState(parsed)
}

const writeDatabaseFile = async (
  dirHandle: FileSystemDirectoryHandle,
  state: CompleteProjectState
): Promise<void> => {
  const fileHandle = await dirHandle.getFileHandle(DB_FILENAME, {
    create: true
  })
  const writable = await fileHandle.createWritable()
  await writable.write(JSON.stringify(state, null, 2))
  await writable.close()
  await noteDbSeen(dirHandle)
}
