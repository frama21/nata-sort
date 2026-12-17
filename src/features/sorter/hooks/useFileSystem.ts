import { useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { t } from "i18next"

import type { PhotoMetadata } from "@/features/media"
import type {
  Ambiguity,
  CatalogAction,
  CatalogWrite,
  CollectionPlan,
  Marks,
  MoveMode,
  NavigationDirection,
  PhotoFile,
  SortedMapping,
  SortFolder,
  SortOperation
} from "@/core/project"
import type { FolderPort } from "@/core/ports"
import {
  createSession,
  selectCanUndo,
  selectCatalogMarks,
  selectCurrentFolder,
  selectCurrentPhoto,
  selectFolderMeta,
  selectOperationStats,
  selectVisible,
  type AssignResult,
  type CatalogDamage,
  type CatalogFilter,
  type Session,
  type SessionActions,
  type SessionEvent,
  type SessionState
} from "@/core/session"
import { haptic } from "@/shared/lib/haptics"
import { dropPhotoUrl, revokeAllPhotoUrls } from "../utils/photo-url.utils"
import { PROJECT_PICKER_OPTIONS } from "../utils/project-picker"
import { validationText } from "../utils/validation-text"

export type { CatalogDamage }

export interface FileSystemHook {
  photos: PhotoFile[]
  currentIndex: number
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

// What only a browser can do for the session: feedback and blob URLs (the session reports them as events).
const onSessionEvent = (event: SessionEvent) => {
  if (event.type === "haptic") haptic(event.kind)
  else if (event.type === "photoUrlDropped") dropPhotoUrl(event.photo)
  else if (event.type === "photoUrlsCleared") revokeAllPhotoUrls()
  else URL.revokeObjectURL(event.url)
}

// The folder the user picks (inside the click that asked for it).
const pickDirectory = async (): Promise<FolderPort> => {
  if (!("showDirectoryPicker" in window)) throw new Error(t("toast.browserUnsupported"))
  return window.showDirectoryPicker(PROJECT_PICKER_OPTIONS)
}

// The folder dragged onto the start screen, once the browser lets us write to it.
const droppedFolder = async (dropped: Promise<FileSystemHandle | null>): Promise<FolderPort> => {
  const handle = await dropped
  if (!handle || handle.kind !== "directory") throw new Error(t("toast.dropNotFolder"))
  // A drop counts as a user gesture, so the browser may ask for write access here.
  const dir = handle as unknown as FolderPort
  const options = { mode: "readwrite" } as const
  if (
    (await dir.queryPermission?.(options)) !== "granted" &&
    (await dir.requestPermission?.(options)) !== "granted"
  ) {
    throw new Error(t("toast.recentPermissionDenied"))
  }
  return dir
}

// The actions of a session as the UI calls them: each delivers its state change at once (React batches the rest).
const bindActions = (session: Session) => {
  const bind = <A extends unknown[], R>(fn: (...args: A) => R) => {
    return (...args: A): R => {
      try {
        return fn(...args)
      } finally {
        session.flush()
      }
    }
  }
  const a = session.actions
  return Object.fromEntries(
    Object.entries(a).map(([name, fn]) => [name, bind(fn as (...args: unknown[]) => unknown)])
  ) as unknown as SessionActions & Pick<FileSystemHook, "loadDirectory" | "openDroppedFolder">
}

const facade = (a: ReturnType<typeof bindActions>, s: SessionState): FileSystemHook => ({
  photos: s.photos,
  currentIndex: s.currentIndex,
  folders: s.folders,
  sortedPhotos: s.sortedPhotos,
  isLoading: s.isLoading,
  error: s.error ? (s.error.text ?? validationText(s.error)) : null,
  clearError: a.clearError,
  sortingKeys: s.sortingKeys,
  moveMode: s.moveMode,
  operations: s.operations,
  rawPreviewUrls: s.rawPreviewUrls,
  rawThumbUrls: s.rawThumbUrls,
  isDecodingRaw: s.isDecodingRaw,
  rawFailedKeys: s.rawFailedKeys,
  metadataByKey: s.metadataByKey,
  canUndo: selectCanUndo(s),
  selectedKeys: s.selectedKeys,
  catalogAmbiguities: s.catalogAmbiguities,
  resolveCatalogAmbiguity: a.resolveCatalogAmbiguity,
  deferCatalogAmbiguities: a.deferCatalogAmbiguities,
  catalogMarks: selectCatalogMarks(s),
  catalogWritable: s.catalogWritable,
  catalogDamage: s.catalogDamage,
  recoverCatalog: a.recoverCatalog,
  dismissCatalogDamage: a.dismissCatalogDamage,
  applyCatalogAction: a.applyCatalogAction,
  setMarksOf: a.setMarksOf,
  collectionPlan: s.collectionPlan,
  applyCollectionChanges: a.applyCollectionChanges,
  projectName: s.projectName,
  projectId: s.projectId,
  loadDirectory: a.loadDirectory,
  openRecentProject: a.openRecentProject,
  openDroppedFolder: a.openDroppedFolder,
  closeProject: a.closeProject,
  addFolder: a.addFolder,
  removeFolder: a.removeFolder,
  setFolderShortcut: a.setFolderShortcut,
  setFolderColor: a.setFolderColor,
  assignPhotoToFolder: a.assignPhotoToFolder,
  undoLastOperation: a.undoLastOperation,
  sortPhotosTo: a.sortPhotosTo,
  getRootHandle: a.getRootHandle,
  externalChange: s.externalChange,
  reloadExternal: a.reloadExternal,
  keepMine: a.keepMine,
  filter: s.filter,
  setFilter: a.setFilter,
  visible: selectVisible(s),
  navigatePhoto: a.navigatePhoto,
  goToIndex: a.goToIndex,
  jumpToNextUnsorted: a.jumpToNextUnsorted,
  recreatePreviewUrl: a.recreatePreviewUrl,
  retryRawDecode: a.retryRawDecode,
  setMoveMode: a.setMoveMode,
  toggleSelect: a.toggleSelect,
  selectOnly: a.selectOnly,
  selectRangeTo: a.selectRangeTo,
  clearSelection: a.clearSelection,
  toggleSelectAll: a.toggleSelectAll,
  batchAssignToFolder: a.batchAssignToFolder,
  getCurrentPhoto: () => selectCurrentPhoto(s),
  getCurrentFolder: () => selectCurrentFolder(s),
  getFolderMeta: folderId => selectFolderMeta(s, folderId),
  getOperationStats: () => selectOperationStats(s)
})

/**
 * The open project as React components use it: a session (`@/core/session`) per hook instance, its state read with
 * `useSyncExternalStore`. Only what needs a browser lives here: the pickers, blob URLs, haptics and the window coming back.
 * @returns The state of the project and what can be done to it.
 */
export const useFileSystem = (): FileSystemHook => {
  const [{ session, actions }] = useState(() => {
    const created = createSession()
    // Never stopped: the session may still report (a late RAW thumbnail to revoke) after the view is gone.
    created.subscribeEvents(onSessionEvent)
    const bound = bindActions(created)
    bound.loadDirectory = () => bound.openFolder(pickDirectory())
    bound.openDroppedFolder = dropped => bound.openFolder(droppedFolder(dropped))
    return { session: created, actions: bound }
  })

  useEffect(() => () => session.dispose(), [session])

  // The window coming back: the session reads the shared catalog again and checks the project database.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void actions.windowFocused()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => document.removeEventListener("visibilitychange", onVisible)
  }, [actions])

  const state = useSyncExternalStore(session.subscribe, session.getState)
  return useMemo(() => facade(actions, state), [actions, state])
}
