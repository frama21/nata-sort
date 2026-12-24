// The contract the sorter's views use to read and drive the open project: the state of the project and what can
// be done to it. The app (`app/binding`) builds it from a session and hands it to the page.
import type { PhotoMetadata } from "@/core/media"
import type {
  MoveMode,
  NavigationDirection,
  PhotoFile,
  SortedMapping,
  SortFolder,
  SortOperation
} from "@/core/project"
import type { Ambiguity, CatalogAction, CatalogWrite, Marks } from "@/core/catalog"
import type { CollectionPlan } from "@/core/collections"
import type { FolderPort } from "@/core/ports"
import type { AssignResult, CatalogDamage, CatalogFilter } from "@/core/session"

export type { CatalogDamage }

export interface FileSystemHook {
  photos: PhotoFile[]
  currentIndex: number
  /** Counts the moves of the current photo; work started for an older one is stale. */
  navEpoch: number
  /** Which way the user is stepping: the photos prepared around the current one lean that way. */
  navDirection: "forward" | "backward"
  folders: SortFolder[]
  sortedPhotos: SortedMapping
  isLoading: boolean
  error: string | null
  /** Dismisses the current error message. */
  clearError: () => void
  /** Keys of photos whose copy/move is in flight (for busy feedback). */
  sortingKeys: ReadonlySet<string>
  moveMode: MoveMode
  operations: SortOperation[]
  rawPreviewUrls: Map<string, string>
  /** Small RAW previews for the filmstrip/grid thumbnails. */
  rawThumbUrls: Map<string, string>
  isDecodingRaw: boolean
  /** RAW photos whose preview could not be decoded (offered a retry). */
  rawFailedKeys: ReadonlySet<string>
  /** Failed because this device has no decoder for the picture. */
  rawUnsupportedKeys: ReadonlySet<string>
  metadataByKey: Map<string, PhotoMetadata>
  canUndo: boolean
  /** Keys of the currently multi-selected photos. */
  selectedKeys: Set<string>
  /** Catalog entries whose file has several candidates after opening a folder: the user is asked. */
  catalogAmbiguities: Ambiguity[]
  /** Answers the first ambiguity: the chosen candidate's path, or null for "none of these" (it becomes missing). */
  resolveCatalogAmbiguity: (id: string, path: string | null) => Promise<void>
  /** "Decide later": stops asking until the folder is opened again. */
  deferCatalogAmbiguities: () => void
  /** Rating, label and flag from the shared catalog, by photo key; a file without data has no entry. */
  catalogMarks: ReadonlyMap<string, Marks>
  /** False while the shared catalog is read-only or damaged: the marks cannot be changed. */
  catalogWritable: boolean
  /** Set while the shared catalog is damaged (the banner offers the way out); null otherwise. */
  catalogDamage: CatalogDamage | null
  /** Restores the damaged catalog from its backup, or starts a new one; the damaged file is kept aside. */
  recoverCatalog: () => Promise<void>
  /** Hides the damaged-catalog banner for this session (the catalog stays read-only). */
  dismissCatalogDamage: () => void
  /**
   * Changes rating, label or flag of the selected photos (else the current one). The same value again clears it.
   * Shows at once; a catalog that cannot be written never affects sorting.
   */
  applyCatalogAction: (action: CatalogAction) => void
  /**
   * Sets rating, label and/or flag of the given photos to explicit values (no toggling), for the AI agent (MCP).
   * Shows at once; resolves with how the catalog write ended.
   */
  setMarksOf: (keys: readonly string[], patch: Partial<Marks>) => Promise<CatalogWrite | "failed" | "skipped">
  /**
   * Another app changed the folder collections in the shared catalog: what applying them does to the disk. Shown
   * as a required confirmation; declining closes the project.
   */
  collectionPlan: CollectionPlan | null
  /** Applies `collectionPlan` to the disk, then reopens the project. */
  applyCollectionChanges: () => Promise<void>

  /** Name of the open project folder, or null when none is open. */
  projectName: string | null
  /** The open project's id in the recent list (its URL, `/project/:id`); null until it is saved there. */
  projectId: string | null
  loadDirectory: () => Promise<void>
  /** Reopens a folder from the recent-projects list (asks for access again if needed). */
  openRecentProject: (id: string) => Promise<void>
  /**
   * Opens a folder dragged onto the start screen. Pass the promise from `item.getAsFileSystemHandle()`,
   * called inside the drop event (the item is only valid there).
   */
  openDroppedFolder: (handle: Promise<FileSystemHandle | null>) => Promise<void>
  /** Gives the open project a display name in the recent list and the top bar. Resolves to false when nothing changed. */
  renameProject: (name: string) => Promise<boolean>
  /** Closes the open project and returns to the start screen. Progress is already saved. */
  closeProject: () => void
  /** Resolves to true when the folder was created (false: nothing was created, the reason is shown). */
  addFolder: (name: string) => Promise<boolean>
  /** Resolves to true when the folder was removed (false: the reason is shown). */
  removeFolder: (folderId: string) => Promise<boolean>
  /** Sets a folder's colour (one of `FOLDER_COLORS`) and saves it. */
  setFolderColor: (folderId: string, color: string) => Promise<void>
  /** Set (or clear, with null) a folder's sort-shortcut key, with validation. */
  setFolderShortcut: (folderId: string, rawKey: string | null) => Promise<void>
  assignPhotoToFolder: (photoIndex: number, folderId: string) => Promise<void>
  /** Resolves to true when the last action was undone. */
  undoLastOperation: () => Promise<boolean>
  /**
   * Copies or moves the photos with these keys into a sort folder (one batch, one undo entry) without moving the
   * current photo, for the AI agent (MCP). `onProgress` is called after each photo.
   */
  sortPhotosTo: (
    keys: readonly string[],
    folderId: string,
    mode: MoveMode,
    onProgress?: (done: number, total: number) => void
  ) => Promise<AssignResult>
  /**
   * True while the project database was changed outside NATA and NATA has unsaved changes of its own: the banner
   * "Project changed outside NATA" asks which version to keep. NATA saves nothing on its own meanwhile.
   */
  externalChange: boolean
  /** Banner: take the other version (reload the project in place). */
  reloadExternal: () => Promise<void>
  /** Banner: keep this version; the next save replaces the file on disk. */
  keepMine: () => Promise<void>
  /** The project folder's handle (for the MCP audit log), or null when no project is open. */
  getRootHandle: () => FolderPort | null
  /** The view filter (rating, labels, flag, unsorted); it only narrows what is shown. */
  filter: CatalogFilter
  /** Changes the filter; the selection and the current photo move to what stays in view. Saved per project. */
  setFilter: (filter: CatalogFilter) => void
  /** Indices into `photos` of the photos in view: all of them without a filter. */
  visible: number[]
  navigatePhoto: (direction: NavigationDirection) => void
  goToIndex: (index: number) => void
  jumpToNextUnsorted: () => void
  recreatePreviewUrl: (photoKey: string) => void
  /** Retries a RAW preview decode that failed. */
  retryRawDecode: (photoKey: string) => void
  /** Decodes a RAW's full-quality preview once; the viewer calls it when the user zooms past 1x. */
  requestFullRaw: (photoKey: string) => void
  /** Tells which photos the gallery shows (their RAW thumbnails are decoded first). Renders nothing. */
  setPhotosInView: (keys: readonly string[]) => void
  setMoveMode: (mode: MoveMode) => void
  toggleSelect: (photoIndex: number) => void
  /** Selects only this photo (or clears the selection when it is already the only one). */
  selectOnly: (photoIndex: number) => void
  selectRangeTo: (photoIndex: number) => void
  clearSelection: () => void
  toggleSelectAll: () => void
  batchAssignToFolder: (folderId: string) => Promise<void>
  getCurrentPhoto: () => PhotoFile | null
  getCurrentFolder: () => { name: string; color: string } | null
  /** Display metadata (name + color) for a folder id, or null if unknown. */
  getFolderMeta: (folderId: string | undefined) => { name: string; color: string } | null
  getOperationStats: () => { success: number; failed: number; total: number }
}
