import { notify, type FolderPort } from "../../../ports/index.ts"
import {
  DB_FILENAME,
  DB_MAJOR,
  DB_VERSION,
  LEGACY_DB_FILENAMES,
  NEWER,
  NOT_BACKED_UP
} from "../constants/index.ts"
import { isValidState, sanitizeState } from "../helpers/index.ts"
import type { CompleteProjectState, LoadedState } from "../types/index.ts"

/**
 * The database file's current modification time.
 * @param dirHandle Handle of the opened project folder.
 * @returns Its `lastModified`, or null when there is no file under the current name.
 */
export const readDbModified = async (dirHandle: FolderPort): Promise<number | null> => {
  try {
    return (await (await dirHandle.getFileHandle(DB_FILENAME)).getFile()).lastModified
  } catch {
    return null
  }
}

/**
 * A new, empty project state.
 * @returns The state of a project that has not sorted anything yet.
 */
export const createFreshState = (): CompleteProjectState => ({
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
})

/**
 * A state file the app cannot use is the user's data, and the fresh database that follows would
 * overwrite it. Copy it aside under a unique name first (best effort, never throws).
 * @param dirHandle Handle of the opened project folder.
 * @param content The unreadable file's text.
 * @returns The backup's file name, or `null` if it could not be written.
 */
const keepUnreadableDatabase = async (dirHandle: FolderPort, content: string): Promise<string | null> => {
  const name = `.nata-sort-db.unreadable-${new Date().toISOString().replace(/[:.]/g, "-")}.json`
  try {
    const writable = await (await dirHandle.getFileHandle(name, { create: true })).createWritable()
    await writable.write(content)
    await writable.close()
    notify({ kind: "success", code: "toast.dbKept", params: { name }, icon: "db" })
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
export const loadProjectState = async (dirHandle: FolderPort): Promise<LoadedState> => {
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
    notify({ kind: "error", code: "toast.dbCorrupt", icon: "db" })
    console.error("[DB] Corrupt JSON, ignoring:", err)
    return (await keepUnreadableDatabase(dirHandle, content)) ? null : NOT_BACKED_UP
  }

  if (!isValidState(parsed)) {
    notify({ kind: "error", code: "toast.dbInvalid", icon: "db" })
    console.warn("[DB] Invalid state shape, ignoring")
    return (await keepUnreadableDatabase(dirHandle, content)) ? null : NOT_BACKED_UP
  }

  if (Number.parseInt(parsed.version, 10) > DB_MAJOR) {
    console.warn(`[DB] Database ${parsed.version} is newer than ${DB_VERSION}, leaving it untouched`)
    return NEWER
  }

  if (parsed.version !== DB_VERSION) {
    notify({
      kind: "error",
      code: "toast.dbIncompatible",
      params: { version: String(parsed.version) },
      icon: "db"
    })
    console.warn(`[DB] Version mismatch (${parsed.version} != ${DB_VERSION}), resetting`)
    return (await keepUnreadableDatabase(dirHandle, content)) ? null : NOT_BACKED_UP
  }

  return sanitizeState(parsed)
}

/**
 * Writes the state to the database file, creating it.
 * @param dirHandle Handle of the opened project folder.
 * @param state What to save.
 */
export const writeDatabaseFile = async (dirHandle: FolderPort, state: CompleteProjectState): Promise<void> => {
  const fileHandle = await dirHandle.getFileHandle(DB_FILENAME, {
    create: true
  })
  const writable = await fileHandle.createWritable()
  await writable.write(JSON.stringify(state, null, 2))
  await writable.close()
}
