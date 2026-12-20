import type { CatalogFile } from "../../catalog/index.ts"
import type { FolderPort, NoticeParams } from "../../ports/index.ts"

/** What NATA last wrote for a folder's collection: the base to tell another app's changes from its own. */
export interface CollectionSnapshot {
  name: string
  fileIds: string[]
}

/** A sort folder as the collection plan sees it: its id and directory name. */
export interface FolderName {
  id: string
  name: string
}

/** A sort folder with its directory. */
export interface FolderRef {
  id: string
  name: string
  dirHandle: FolderPort
}

/** What another app changed in the folder collections, to apply to the disk. */
export interface CollectionPlan {
  /**
   * The collection was renamed; `conflict` says why the directory cannot follow (then it is skipped): `"exists"`
   * for a name in use, otherwise the i18n code of the reason the name is invalid (with its values in `conflictParams`).
   */
  renames: { folderId: string; from: string; to: string; conflict: string | null; conflictParams?: NoticeParams }[]
  /** The collection was deleted: the folder leaves NATA's list, the directory stays. */
  removed: { folderId: string; name: string }[]
  /** Files added to the collection that are not in the directory yet (`path` is where they are now). */
  adds: { folderId: string; fileId: string; path: string }[]
  /** Files taken out of the collection that are still in the directory. */
  removals: { folderId: string; fileId: string; path: string }[]
}

/** What applying a plan changed, for the caller's state. */
export interface ApplyResult {
  failed: number
  /** Folders whose directory now has a new name. */
  renamed: Record<string, { name: string; dirHandle: FolderPort }>
  removedFolderIds: string[]
  /** Root photos now sorted into a folder (photo key → folder id). */
  sorted: Record<string, string>
  /** Root photos no longer sorted into the given folder. */
  unsorted: { key: string; folderId: string }[]
}

/** What to change when the collections are written, besides the folders themselves. */
export interface SyncOptions {
  /** Collections of deleted folders to remove. */
  removedIds?: readonly string[]
  /** Entries of files NATA deleted. */
  dropPaths?: readonly string[]
}

/** A media file of a directory. */
export interface MediaFile {
  name: string
  file: File
}

/** The part of a catalog entry read from a file that has no entry yet (its marks come from a twin or are empty). */
export type FreshInfo = Omit<CatalogFile, "path" | "rating" | "colorLabel" | "flag" | "keywords">

/** What `applyCollectionPlan` carries from one step to the next. */
export interface ApplyState {
  root: FolderPort
  out: ApplyResult
  removed: ReadonlySet<string>
  current: Map<string, { name: string; dir: FolderPort }>
  prefixes: { from: string; to: string }[]
  moves: { from: string; to: string }[]
  dropPaths: string[]
}
