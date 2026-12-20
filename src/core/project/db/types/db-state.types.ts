import type { PhotoMetadata } from "../../../media/index.ts"
import type { CollectionSnapshot } from "../../collections/index.ts"
import type { ProjectState, SortOperation, SortedMapping } from "../../types/index.ts"
import type { NEWER, NOT_BACKED_UP } from "../constants/index.ts"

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

/** What `updateDatabaseAfterOperation` changes: mapping patches, removed keys, the current index and the operations to log. */
export interface OperationUpdate {
  /** Mappings to set/overwrite (photoKey -> folderId). */
  sortedPatch?: SortedMapping
  /** Mapping keys to remove (undo / delete). */
  removedKeys?: string[]
  currentIndex: number
  /** Sort actions to append to the log; omit for mapping-only changes (undo). */
  operations?: SortOperation[]
  totalPhotos: number
}

/** The saved state, `null` if it is missing or unusable, or the `NEWER` / `NOT_BACKED_UP` sentinel. */
export type LoadedState = CompleteProjectState | null | typeof NEWER | typeof NOT_BACKED_UP
