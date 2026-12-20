import type { FolderPort } from "../../../ports/index.ts"
import { readDbModified } from "../services/index.ts"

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
let readOnlyFor: FolderPort | null = null

// When NATA last read or wrote each project's database file (its `lastModified`), to tell a change made outside NATA
// (another app, a text editor, an AI agent without the tab) from NATA's own writes.
const seenModified = new WeakMap<FolderPort, number>()

// While the "Project changed outside NATA" banner is up, nothing is saved on its own (the metadata cache and the
// folder-collection snapshots); only what the user does is written.
let holdAutosave = false

/**
 * Runs a task after every earlier one has finished.
 * @param task The write to run.
 * @returns What the task returns.
 */
export const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
  const run = writeChain.then(task, task)
  // Keep the chain alive even if a task rejects.
  writeChain = run.then(
    () => undefined,
    () => undefined
  )
  return run
}

/**
 * Marks a folder as unwritable this session (or clears the mark with `null`).
 * @param dirHandle The folder, or null.
 */
export const setReadOnlyFor = (dirHandle: FolderPort | null): void => {
  readOnlyFor = dirHandle
}

/**
 * Whether nothing is saved to this folder (see `readOnlyFor`).
 * @param dirHandle Handle of the opened project folder.
 * @returns True when the folder is unwritable this session.
 */
export const isReadOnlyFor = (dirHandle: FolderPort): boolean => readOnlyFor === dirHandle

/**
 * Whether the saves NATA does on its own are paused (see `holdAutosave`).
 * @returns True while the external-change banner is shown.
 */
export const isAutosaveHeld = (): boolean => holdAutosave

/**
 * Pauses or resumes the saves NATA does on its own while the external-change banner is shown.
 * @param hold True to pause.
 */
export const holdDbAutosave = (hold: boolean): void => {
  holdAutosave = hold
}

/**
 * Remembers the database file's current modification time as "known to NATA".
 * @param dirHandle Handle of the opened project folder.
 */
export const noteDbSeen = async (dirHandle: FolderPort): Promise<void> => {
  const modified = await readDbModified(dirHandle)
  // No file under the current name (yet): nothing to compare against.
  if (modified !== null) seenModified.set(dirHandle, modified)
}

/**
 * "Keep mine": the file on disk is no longer news, the next write replaces it.
 * @param dirHandle Handle of the opened project folder.
 */
export const acceptDbOnDisk = noteDbSeen

/**
 * Whether the database file was changed by someone other than NATA since NATA last read or wrote it.
 * @param dirHandle Handle of the opened project folder.
 * @returns True when its modification time differs from the last one NATA knows.
 */
export const dbChangedOutside = async (dirHandle: FolderPort): Promise<boolean> => {
  const known = seenModified.get(dirHandle)
  if (known === undefined) return false
  const modified = await readDbModified(dirHandle)
  return modified !== null && modified !== known
}
