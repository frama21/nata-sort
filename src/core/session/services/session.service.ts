// The session ("Sesi project"): everything about an open project that is not a view. It opens, restores and closes a
// project, keeps its folders, sorts and undoes, marks photos in the shared catalog, follows another app and the
// database changing outside, and prepares RAW previews and metadata in the background. It holds state (plain data), says
// things with codes (`notify`, `error`) and leaves what only a browser can do (pickers, blob URLs, haptics) to the app,
// which learns of it through events. This file only composes the services of the topics.
import { createRuntime, createStore, initialState } from "../helpers/index.ts"
import type { Session, SessionActions, SessionContext, SessionEvent } from "../types/index.ts"
import { createAssignService } from "./assign.service.ts"
import { createCatalogMovesService } from "./catalog-moves.service.ts"
import { createCatalogSyncService } from "./catalog-sync.service.ts"
import { createCollectionApplyService } from "./collection-apply.service.ts"
import { createCollectionSyncService } from "./collection-sync.service.ts"
import { createFoldersService } from "./folders.service.ts"
import { createMarksService } from "./marks.service.ts"
import { createMetadataService } from "./metadata.service.ts"
import { createNavigationService } from "./navigation.service.ts"
import { createNoticeService } from "./notice.service.ts"
import { createProjectLifecycleService } from "./project-lifecycle.service.ts"
import { createProjectOpenService } from "./project-open.service.ts"
import { createProjectScanService } from "./project-scan.service.ts"
import { createRawPreviewService } from "./raw-preview.service.ts"
import { createRawQueueService } from "./raw-queue.service.ts"
import { createRawThumbnailsService } from "./raw-thumbnails.service.ts"
import { createSelectionService } from "./selection.service.ts"
import { createUndoService } from "./undo.service.ts"

/**
 * Makes a session: no project is open yet. It reaches the platform through the ports `configureCore` was given.
 * @returns The session.
 */
export const createSession = (): Session => {
  const store = createStore(initialState())

  // EVENTS: what the platform does for the session.
  const eventListeners = new Set<(event: SessionEvent) => void>()
  const emit = (event: SessionEvent) => {
    for (const listener of [...eventListeners]) listener(event) // NOSONAR: iterate a copy, a listener may unsubscribe while they run
  }
  const ctx: SessionContext = { get: store.get, set: store.set, watch: store.watch, emit, rt: createRuntime() }

  // The services are made in an order that matters twice: a service needs the ones it uses, and the watchers they
  // register run in the order of registration (the navigation counter first, the readers of it after).
  const notices = createNoticeService(ctx)
  const collectionSync = createCollectionSyncService(ctx, { notice: notices.notice })
  const catalogSync = createCatalogSyncService(ctx, { notice: notices, collectionSync })
  const navigation = createNavigationService(ctx)
  const metadata = createMetadataService(ctx)
  const rawPreview = createRawPreviewService(ctx)
  createRawQueueService(ctx, { rawPreview })
  const rawThumbnails = createRawThumbnailsService(ctx)
  const catalogMoves = createCatalogMovesService(ctx, { notice: notices.notice })
  const marks = createMarksService(ctx, { notice: notices.notice })
  const folders = createFoldersService(ctx, { notices, collectionSync, catalogMoves, marks })
  const assign = createAssignService(ctx, { notices, collectionSync, catalogMoves })
  const undo = createUndoService(ctx, { notices, collectionSync, catalogMoves })
  const selection = createSelectionService(ctx)
  const scan = createProjectScanService({ tell: notices.tell })
  const projectOpen = createProjectOpenService(ctx, { notices, scan, rawPreview, collectionSync, catalogSync })
  const lifecycle = createProjectLifecycleService(ctx, {
    notices,
    projectOpen,
    catalogSync,
    collectionSync,
    rawPreview,
    metadata
  })
  const collectionApply = createCollectionApplyService(ctx, { notices, collectionSync, projectOpen })

  const actions: SessionActions = {
    clearError: () => notices.setError(null),
    resolveCatalogAmbiguity: catalogSync.resolveCatalogAmbiguity,
    deferCatalogAmbiguities: catalogSync.deferCatalogAmbiguities,
    recoverCatalog: catalogSync.recoverDamagedCatalog,
    dismissCatalogDamage: catalogSync.dismissCatalogDamage,
    applyCatalogAction: marks.applyCatalogAction,
    setMarksOf: marks.setMarksOf,
    applyCollectionChanges: collectionApply.applyCollectionChanges,
    openFolder: projectOpen.openFolder,
    openRecentProject: projectOpen.openRecentProject,
    renameProject: lifecycle.renameProject,
    closeProject: lifecycle.closeProject,
    addFolder: folders.addFolder,
    removeFolder: folders.removeFolder,
    setFolderColor: folders.setFolderColor,
    setFolderShortcut: folders.setFolderShortcut,
    assignPhotoToFolder: assign.assignPhotoToFolder,
    undoLastOperation: undo.undoLastOperation,
    sortPhotosTo: assign.sortPhotosTo,
    reloadExternal: lifecycle.reloadExternal,
    keepMine: lifecycle.keepMine,
    getRootHandle: () => ctx.rt.rootHandle,
    setFilter: marks.setFilter,
    navigatePhoto: navigation.navigatePhoto,
    goToIndex: navigation.goToIndex,
    jumpToNextUnsorted: navigation.jumpToNextUnsorted,
    recreatePreviewUrl: rawPreview.recreatePreviewUrl,
    retryRawDecode: rawPreview.retryRawDecode,
    requestFullRaw: rawPreview.requestFullRaw,
    setPhotosInView: rawThumbnails.setPhotosInView,
    setMoveMode: lifecycle.setMoveMode,
    toggleSelect: selection.toggleSelect,
    selectOnly: selection.selectOnly,
    selectRangeTo: selection.selectRangeTo,
    clearSelection: selection.clearSelection,
    toggleSelectAll: selection.toggleSelectAll,
    batchAssignToFolder: assign.batchAssignToFolder,
    windowFocused: lifecycle.windowFocused
  }

  return {
    getState: store.get,
    subscribe: store.subscribe,
    actions,
    subscribeEvents: listener => {
      eventListeners.add(listener)
      return () => {
        eventListeners.delete(listener)
      }
    },
    flush: store.flush,
    dispose: () => {
      rawPreview.revokeAllUrls()
      metadata.flushMetadata()
      collectionSync.cancelCollectionSync()
      store.dispose()
    }
  }
}
