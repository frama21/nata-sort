import type { PhotoMetadata } from "../../../media/index.ts"
import type { CollectionSnapshot } from "../../collections/index.ts"
import { normalizeFolderColor } from "../../helpers/index.ts"
import type { SortFolder } from "../../types/index.ts"
import {
  DANGEROUS_KEYS,
  MAX_COLLECTION_FILES,
  MAX_FOLDERS,
  MAX_METADATA_ENTRIES,
  MAX_OPERATIONS,
  MAX_SORTED_ENTRIES
} from "../constants/index.ts"
import type { CompleteProjectState, OperationUpdate } from "../types/index.ts"

/**
 * Whether a parsed value has the shape of a project database (not yet bounded or sanitized).
 * @param state The parsed JSON.
 * @returns True when the required fields are there.
 */
export const isValidState = (state: unknown): state is CompleteProjectState => {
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
export const safeRecord = <T>(input: unknown, valueOk: (v: unknown) => v is T, max: number): Record<string, T> => {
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
export const isPlausibleFolderName = (name: string): boolean =>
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
export const sanitizeState = (s: CompleteProjectState): CompleteProjectState => ({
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

/**
 * The state change a sort operation makes. Merges the delta into the CURRENT (serialized) map rather than
 * overwriting it wholesale, so overlapping writers can't clobber each other's mappings.
 * @param current The state as just read from the file.
 * @param update What changed.
 * @returns The fields to patch: mapping, index, operation log and stats.
 */
export const operationPatch = (
  current: CompleteProjectState,
  update: OperationUpdate
): Partial<CompleteProjectState> => {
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
}

/**
 * The slim, serializable form of the sort folders that the database stores.
 * @param folders Current sort folders.
 * @returns Id, name, shortcut, colour and creation time of each (no handles).
 */
export const folderRecords = (folders: SortFolder[]): CompleteProjectState["folders"] =>
  folders.map(f => ({
    id: f.id,
    name: f.name,
    shortcut: f.shortcut,
    color: f.color,
    createdAt: f.createdAt
  }))
