import type { FolderPort } from "../../ports/index.ts"
import type { MoveMode, NavigationDirection } from "../../project/index.ts"
import type { CatalogAction, CatalogWrite, Marks } from "../../catalog/index.ts"
import type { CatalogFilter } from "./filter.types.ts"

/** How many photos of one assign went through, and how many failed. */
export interface AssignResult {
  ok: number
  failed: number
}

/** What can be done to the session. */
export interface SessionActions {
  /** Dismisses the current error message. */
  clearError: () => void
  resolveCatalogAmbiguity: (id: string, path: string | null) => Promise<void>
  deferCatalogAmbiguities: () => void
  /** Restores the damaged catalog from its backup, or starts a new one; the damaged file is kept aside. */
  recoverCatalog: () => Promise<void>
  dismissCatalogDamage: () => void
  applyCatalogAction: (action: CatalogAction) => void
  setMarksOf: (keys: readonly string[], patch: Partial<Marks>) => Promise<CatalogWrite | "failed" | "skipped">
  /** Applies `collectionPlan` to the disk, then reopens the project. */
  applyCollectionChanges: () => Promise<void>
  /**
   * Opens a folder, replacing any open project. A promise is awaited inside, so a failure to pick it ends as an
   * error of the session (an `AbortError` ends quietly); the loading notice is shown meanwhile.
   */
  openFolder: (folder: FolderPort | Promise<FolderPort>) => Promise<void>
  /** Reopens a folder from the recent-projects list (asks for access again if needed). */
  openRecentProject: (id: string) => Promise<void>
  /** Gives the open project a display name in the recent list and the top bar. Resolves to false when nothing changed. */
  renameProject: (name: string) => Promise<boolean>
  closeProject: () => void
  /** Resolves to true when the folder was created (false: nothing was created, the reason is in `error`). */
  addFolder: (name: string) => Promise<boolean>
  /** Resolves to true when the folder was removed (false: the reason is in `error`). */
  removeFolder: (folderId: string) => Promise<boolean>
  setFolderColor: (folderId: string, color: string) => Promise<void>
  setFolderShortcut: (folderId: string, rawKey: string | null) => Promise<void>
  assignPhotoToFolder: (photoIndex: number, folderId: string) => Promise<void>
  /** Resolves to true when the last action was undone. */
  undoLastOperation: () => Promise<boolean>
  sortPhotosTo: (
    keys: readonly string[],
    folderId: string,
    mode: MoveMode,
    onProgress?: (done: number, total: number) => void
  ) => Promise<AssignResult>
  reloadExternal: () => Promise<void>
  keepMine: () => Promise<void>
  /** The project folder, or null when no project is open. */
  getRootHandle: () => FolderPort | null
  setFilter: (filter: CatalogFilter) => void
  navigatePhoto: (direction: NavigationDirection) => void
  goToIndex: (index: number) => void
  jumpToNextUnsorted: () => void
  recreatePreviewUrl: (photoKey: string) => void
  retryRawDecode: (photoKey: string) => void
  /** Decodes a RAW photo's full-quality preview once (the user zoomed in); needs its embedded preview first. */
  requestFullRaw: (photoKey: string) => void
  /** The gallery tells which photos it shows: their thumbnails are made first. */
  setPhotosInView: (keys: readonly string[]) => void
  setMoveMode: (mode: MoveMode) => Promise<void>
  toggleSelect: (photoIndex: number) => void
  selectOnly: (photoIndex: number) => void
  selectRangeTo: (photoIndex: number) => void
  clearSelection: () => void
  toggleSelectAll: () => void
  batchAssignToFolder: (folderId: string) => Promise<void>
  /**
   * The window became visible again (the platform tells): the shared catalog is read again to follow another app,
   * and the project database is checked for a change made outside. Resolves when both are done.
   */
  windowFocused: () => Promise<void>
}
