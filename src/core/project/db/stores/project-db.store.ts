import type { PhotoMetadata } from "../../../media/index.ts"
import { notify, type FolderPort } from "../../../ports/index.ts"
import type { CollectionSnapshot } from "../../collections/index.ts"
import type { MoveMode, SortFolder } from "../../types/index.ts"
import { beginSave, endSave } from "../../stores/index.ts"
import { NEWER, NOT_BACKED_UP } from "../constants/index.ts"
import { folderRecords, operationPatch } from "../helpers/index.ts"
import { createFreshState, loadProjectState, writeDatabaseFile } from "../services/index.ts"
import type { CompleteProjectState, OperationUpdate } from "../types/index.ts"
import { enqueue, isAutosaveHeld, isReadOnlyFor, noteDbSeen, setReadOnlyFor } from "./db-session.store.ts"

/**
 * Writes the state, then remembers the file's new modification time as "known to NATA".
 * @param dirHandle Handle of the opened project folder.
 * @param state What to save.
 */
const persist = async (dirHandle: FolderPort, state: CompleteProjectState): Promise<void> => {
  await writeDatabaseFile(dirHandle, state)
  await noteDbSeen(dirHandle)
}

/**
 * Initialize or load project database.
 * - If the DB exists and is valid: load and return it.
 * - Otherwise: create a fresh database file.
 * @param dirHandle Handle of the opened project folder.
 * @returns The loaded or freshly created project state.
 */
export const initProjectDatabase = async (dirHandle: FolderPort): Promise<CompleteProjectState> =>
  enqueue(async () => {
    setReadOnlyFor(null)
    const existing = await loadProjectState(dirHandle)
    if (existing && existing !== NEWER && existing !== NOT_BACKED_UP) {
      await noteDbSeen(dirHandle)
      return existing
    }

    const freshState = createFreshState()

    if (existing === NEWER || existing === NOT_BACKED_UP) {
      // Keep the file untouched and work from memory; say so once.
      setReadOnlyFor(dirHandle)
      notify({
        kind: "success",
        code: existing === NEWER ? "toast.dbNewer" : "toast.dbNotBackedUp",
        icon: "folder"
      })
      return freshState
    }

    await persist(dirHandle, freshState)
    notify({ kind: "success", code: "toast.dbCreated", icon: "db" })
    return freshState
  })

/**
 * Shared read-modify-write for every DB mutation. Loads the current state,
 * applies `patch`, and persists it — all inside the single write queue.
 * `timestamp` is refreshed automatically. On failure it always logs, and when
 * `errorCode` is provided it raises an error notice (and clears the loading
 * toast); omitting `errorCode` means "fail silently" — used by the debounced
 * metadata-cache write so a transient error never spams the user.
 * @param dirHandle Handle of the opened project folder.
 * @param patch Receives the current state and returns the next one.
 * @param errorCode Notice code (i18n key) raised if the write fails.
 * @returns Resolves when the write has finished.
 */
const mutateDatabase = async (
  dirHandle: FolderPort,
  patch: (current: CompleteProjectState) => Partial<CompleteProjectState>,
  errorCode?: string
): Promise<void> => {
  if (isReadOnlyFor(dirHandle)) return // see `readOnlyFor`: nothing is saved to this folder
  if (isAutosaveHeld() && !errorCode) return // see `holdAutosave`
  // Only writes the user can see count as "saving"; the silent metadata cache write doesn't.
  if (errorCode) beginSave()
  return enqueue(async () => {
    try {
      const current = await loadProjectState(dirHandle)
      if (!current || current === NEWER || current === NOT_BACKED_UP) return
      await persist(dirHandle, {
        ...current,
        ...patch(current),
        timestamp: Date.now()
      })
    } catch (err) {
      if (errorCode) {
        notify({ kind: "error", code: errorCode, icon: "db" })
      }
      console.error("[DB] update failed:", err)
    } finally {
      if (errorCode) notify({ kind: "clear" })
    }
  }).finally(() => {
    if (errorCode) endSave()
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
  dirHandle: FolderPort,
  update: OperationUpdate
): Promise<void> => mutateDatabase(dirHandle, current => operationPatch(current, update), "toast.dbSaveFailed")

/**
 * Update database after folder change (add/remove).
 * @param dirHandle Handle of the opened project folder.
 * @param folders Current sort folders.
 * @returns Resolves when the write has finished.
 */
export const updateDatabaseFolders = async (dirHandle: FolderPort, folders: SortFolder[]): Promise<void> =>
  mutateDatabase(dirHandle, () => ({ folders: folderRecords(folders) }), "toast.dbFoldersFailed")

/**
 * Update database after mode change.
 * @param dirHandle Handle of the opened project folder.
 * @param moveMode The new copy/cut mode.
 * @returns Resolves when the write has finished.
 */
export const updateDatabaseMode = async (dirHandle: FolderPort, moveMode: MoveMode): Promise<void> =>
  mutateDatabase(dirHandle, () => ({ moveMode }), "toast.dbModeFailed")

/**
 * Persist the lazily-extracted metadata cache (debounced by the caller).
 * @param dirHandle Handle of the opened project folder.
 * @param metadataCache Metadata keyed by file name.
 * @returns Resolves when the write has finished.
 */
export const updateDatabaseMetadata = async (
  dirHandle: FolderPort,
  metadataCache: Record<string, PhotoMetadata>
): Promise<void> => mutateDatabase(dirHandle, () => ({ metadataCache }))

/**
 * Persist what NATA last wrote for the folder collections in the shared catalog.
 * @param dirHandle Handle of the opened project folder.
 * @param collectionSnapshots By folder id.
 * @returns Resolves when the write has finished.
 */
export const updateDatabaseCollections = async (
  dirHandle: FolderPort,
  collectionSnapshots: Record<string, CollectionSnapshot>
): Promise<void> => mutateDatabase(dirHandle, () => ({ collectionSnapshots }))
