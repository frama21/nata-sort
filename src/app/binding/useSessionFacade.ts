// The binding (the adapter, "Binding state" in nata-arsitektur-headless.html): one session per use of the sorter
// page, its state read with `useSyncExternalStore`, handed to the page as the facade `FileSystemHook`.
// Only what needs a browser lives here: the pickers, blob URLs, haptics and the window coming back.
import { useEffect, useMemo, useState, useSyncExternalStore } from "react"

import {
  createSession,
  selectCanUndo,
  selectCatalogMarks,
  selectCurrentFolder,
  selectCurrentPhoto,
  selectFolderMeta,
  selectOperationStats,
  selectVisible,
  type Session,
  type SessionActions,
  type SessionEvent,
  type SessionState
} from "@/core/session"
import type { FileSystemHook } from "@/features/sorter/types/file-system.types"
import { dropPhotoUrl, revokeAllPhotoUrls } from "@/features/sorter/utils/photo-url.utils"
import { revokeAllThumbUrls } from "@/features/sorter/utils/thumb-url.utils"
import { validationText } from "@/features/sorter/utils/validation-text"
import { haptic } from "@/shared/lib/haptics"
import { droppedFolder, pickDirectory } from "../platform/folder-picker"

// What only a browser can do for the session: feedback and blob URLs (the session reports them as events).
const onSessionEvent = (event: SessionEvent) => {
  if (event.type === "haptic") haptic(event.kind)
  else if (event.type === "photoUrlDropped") dropPhotoUrl(event.photo)
  else if (event.type === "photoUrlsCleared") {
    revokeAllPhotoUrls()
    revokeAllThumbUrls()
  } else URL.revokeObjectURL(event.url)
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
  navEpoch: s.navEpoch,
  navDirection: s.navDirection,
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
  renameProject: a.renameProject,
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
  requestFullRaw: a.requestFullRaw,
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
 * The open project as the sorter page uses it: a session (`@/core/session`) per hook instance, disposed when the
 * component unmounts, its state read with `useSyncExternalStore`.
 * @returns The state of the project and what can be done to it.
 */
export const useSessionFacade = (): FileSystemHook => {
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
