// The shapes of the session ("Sesi project"): its state (plain data), what can be done to it, and what it reports
// besides state. The session says things with codes (see `ports/notice`), never with words.
import type { PhotoMetadata } from "../media/types/media.types"
import type { CatalogAction, Marks } from "../project/catalog/marks"
import type { CatalogWrite } from "../project/catalog/catalog.service"
import type { Ambiguity } from "../project/catalog/track"
import type { CollectionPlan } from "../project/collections/collections"
import type {
  MoveMode,
  NavigationDirection,
  PhotoFile,
  SortFolder,
  SortOperation,
  SortedMapping
} from "../project/project.types"
import type { FolderPort } from "../ports/folder.types"
import type { NoticeParams } from "../ports/notice"
import type { CatalogFilter } from "./filter"
import type { NavDirection } from "./window"

/** One sorted photo of an undoable action. */
export interface UndoItem {
  photoKey: string
  photoName: string
  /** The actual name written to the target (may differ on collision). */
  createdName: string
  folderId: string
  mode: MoveMode
}

/** One undoable action: a single sort, a batch sort, or a reject (1..N files). */
export interface UndoEntry {
  items: UndoItem[]
  /** Index to return to after the action is undone. */
  anchorIndex: number
}

/** How many photos of one assign went through, and how many failed. */
export interface AssignResult {
  ok: number
  failed: number
}

/** The damaged shared catalog: whether a valid backup can restore it, and whether its banner was closed. */
export interface CatalogDamage {
  backup: boolean
  hidden: boolean
}

/**
 * The error the session shows: an i18n key with its values, which the UI translates. `text` is set instead (with an
 * empty `code`) for the message of an unexpected failure, which is shown as it is.
 */
export interface SessionError {
  code: string
  params?: NoticeParams
  text?: string
}

/** Everything the UI shows about the open project. Immutable: a change makes a new object. */
export interface SessionState {
  photos: PhotoFile[]
  currentIndex: number
  /** Counts the moves of `currentIndex`: work started for an older value is stale. */
  navEpoch: number
  /** Which way the user is stepping (see `window.ts`): the preparation window leans that way. */
  navDirection: NavDirection
  folders: SortFolder[]
  sortedPhotos: SortedMapping
  isLoading: boolean
  error: SessionError | null
  moveMode: MoveMode
  operations: SortOperation[]
  undoStack: UndoEntry[]
  projectName: string | null
  projectId: string | null
  /** The view filter, kept per project. */
  filter: CatalogFilter
  /** Photos that left the filter because they were just marked: they stay in view until the user moves on. */
  pinned: ReadonlySet<string>
  rawPreviewUrls: Map<string, string>
  /** Small RAW previews for the filmstrip/grid thumbnails. */
  rawThumbUrls: Map<string, string>
  isDecodingRaw: boolean
  /** Counts the "retry" of a failed RAW preview (the decode runs again when it changes). */
  rawRetryTick: number
  /** RAW photos whose preview could not be decoded (offered a retry). */
  rawFailedKeys: ReadonlySet<string>
  metadataByKey: Map<string, PhotoMetadata>
  selectedKeys: Set<string>
  /** The project database was changed outside NATA while NATA had unsaved changes. */
  externalChange: boolean
  /** Keys of photos whose copy/move is in flight. */
  sortingKeys: ReadonlySet<string>
  catalogAmbiguities: Ambiguity[]
  /** Marks by catalog path (relative to the project folder), so a root file and a same-named file in a folder differ. */
  marksByPath: ReadonlyMap<string, Marks>
  /** Where a cut put a photo now (`Folder/name`), by photo key; the others are at the root under their name. */
  movedPaths: Readonly<Record<string, string>>
  catalogWritable: boolean
  catalogDamage: CatalogDamage | null
  /** Another app changed the folder collections: what applying them does to the disk (a required confirmation). */
  collectionPlan: CollectionPlan | null
}

/** Something the session reports besides state: the platform does it (feedback, blob URLs). */
export type SessionEvent =
  | { type: "haptic"; kind: "success" | "error" }
  /** The preview URL of this photo is to be forgotten (it is made again on the next use). */
  | { type: "photoUrlDropped"; photo: PhotoFile }
  /** Every preview URL of the photos is to be revoked (a project closed or reloaded). */
  | { type: "photoUrlsCleared" }
  /** A URL a RAW decoder returned is no longer used: revoke it. */
  | { type: "urlRevoked"; url: string }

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

/** The session of one open project: state, what can be done to it, and what it reports. */
export interface Session {
  /** The current state (always up to date, also before the listeners were called). */
  getState: () => SessionState
  /** Calls `listener` once per tick after state changes, however many changes there were. */
  subscribe: (listener: () => void) => () => void
  actions: SessionActions
  /** Calls `listener` for each event, at once. */
  subscribeEvents: (listener: (event: SessionEvent) => void) => () => void
  /** Delivers the pending notification now instead of at the end of the tick (for a caller that must see it at once). */
  flush: () => void
  /** What a view's unmount did: revokes the URLs, writes the pending metadata, stops the timers and the background work. */
  dispose: () => void
}
