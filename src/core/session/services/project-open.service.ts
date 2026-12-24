// DIRECTORY LOADING: opens the folder the app picked (or a recent one), replacing any open project.
import { CoreError, type FolderPort } from "../../ports/index.ts"
import { type PhotoFile, type SortFolder, type SortedMapping } from "../../project/index.ts"
import {
  holdDbAutosave,
  initProjectDatabase,
  updateDatabaseFolders,
  updateDatabaseMetadata
} from "../../db/index.ts"
import { releaseCatalogShortcuts } from "../../folders/index.ts"
import { getRecentProject, saveRecentProject } from "../../recent/index.ts"
import { NO_FILTER, NO_PINNED } from "../constants/index.ts"
import type { SessionContext } from "../types/index.ts"
import { summarizeLeftOut } from "../helpers/index.ts"
import { loadFilter } from "./filter.service.ts"
import type { createCatalogSyncService } from "./catalog-sync.service.ts"
import type { createCollectionSyncService } from "./collection-sync.service.ts"
import type { createNoticeService } from "./notice.service.ts"
import type { createProjectScanService } from "./project-scan.service.ts"
import type { createRawPreviewService } from "./raw-preview.service.ts"

// Drops mappings that point at folders that no longer exist.
const restoreSorted = (sorted: SortedMapping, folders: readonly SortFolder[]): SortedMapping => {
  const validFolderIds = new Set(folders.map(f => f.id))
  const restored: SortedMapping = {}
  for (const [photoKey, folderId] of Object.entries(sorted)) {
    if (validFolderIds.has(folderId)) restored[photoKey] = folderId
  }
  return restored
}

/**
 * Makes the project-open service of a session.
 * @param ctx - What the services of the session share.
 * @param deps - The services it uses.
 * @param deps.notices - The notice service.
 * @param deps.scan - Lists and orders the photos.
 * @param deps.rawPreview - Lets the old previews go.
 * @param deps.collectionSync - The folder-collection service.
 * @param deps.catalogSync - The catalog service.
 * @returns Opening a project.
 */
export const createProjectOpenService = (
  ctx: SessionContext,
  deps: {
    notices: ReturnType<typeof createNoticeService>
    scan: ReturnType<typeof createProjectScanService>
    rawPreview: ReturnType<typeof createRawPreviewService>
    collectionSync: ReturnType<typeof createCollectionSyncService>
    catalogSync: ReturnType<typeof createCatalogSyncService>
  }
) => {
  const { set, rt } = ctx
  const { tell, clearNotice, setError } = deps.notices
  const { scanPhotos, orderByCaptureDate } = deps.scan
  const { revokeAllUrls } = deps.rawPreview
  const { cancelCollectionSync } = deps.collectionSync
  const { runCatalogOpenSteps } = deps.catalogSync
  /** The project the filter in the state was loaded for. */
  let filterFor: string | null = null

  // The project id changes with the project; the filter is kept per project, so another project's is not carried over.
  const setProjectId = (id: string | null) => {
    set({ projectId: id })
    if (id === filterFor) return
    filterFor = id
    set({ filter: id ? loadFilter(id) : NO_FILTER, pinned: NO_PINNED })
  }

  // Reloading a (possibly different) folder: drop the previous session.
  const dropPreviousSession = () => {
    revokeAllUrls()
    rt.rawDecodeQueue.clear()
    rt.failedRawDecodes.clear()
    set({ rawFailedKeys: new Set(), rawUnsupportedKeys: new Set() })
    rt.metaQueue.clear()
    rt.rawDimsDone.clear()
    set({ undoStack: [], selectedKeys: new Set() })
    rt.selectionAnchor = null
    set({ externalChange: false })
    holdDbAutosave(false)
    set({
      catalogAmbiguities: [],
      marksByPath: new Map(),
      movedPaths: {},
      catalogWritable: true,
      catalogDamage: null
    })
    rt.catalogNoticeShown = false
    cancelCollectionSync()
    rt.collectionsReady = false
    rt.collectionStart = null
    rt.removedCollections.clear()
    rt.dropPaths.clear()
    set({ collectionPlan: null })
  }

  // RESTORE STATE from database: the sort folders that are still on disk.
  const restoreFolders = async (dirHandle: FolderPort, saved: Omit<SortFolder, "dirHandle">[]) => {
    const restoredFolders: SortFolder[] = []
    rt.folderDirHandles.clear()
    for (const folder of saved) {
      try {
        const folderHandle = await dirHandle.getDirectoryHandle(folder.name)
        restoredFolders.push({ ...folder, dirHandle: folderHandle })
        rt.folderDirHandles.set(folder.id, folderHandle)
      } catch {
        tell("error", "toast.folderNotFound", "folder", { name: folder.name })
        console.warn(`[Hook] Folder ${folder.name} not found, skipping`)
      }
    }

    // P and X belong to the catalog now: a folder that still has one keeps existing, without the shortcut.
    const { folders: freed, released } = releaseCatalogShortcuts(restoredFolders)
    if (released.length > 0) {
      restoredFolders.splice(0, restoredFolders.length, ...freed)
      void updateDatabaseFolders(dirHandle, restoredFolders)
      tell("success", "toast.shortcutsReleased", "folder", { names: released.join(", ") })
    }
    return restoredFolders
  }

  // Adds the project to the recent list, and takes a name given there once it is known.
  const rememberRecent = (dirHandle: FolderPort, count: number) => {
    void saveRecentProject(dirHandle, count).then(async id => {
      // Only if this folder is still the open one (it may have been closed or replaced meanwhile).
      if (!id || rt.rootHandle !== dirHandle) return
      setProjectId(id)
      // A name given in the recent list replaces the folder's in the top bar.
      const recent = await getRecentProject(id)
      if (recent?.renamed && rt.rootHandle === dirHandle) set({ projectName: recent.name })
    })
  }

  // An in-place reload stays on the photo in view and keeps the selection of photos that are still there.
  const keepViewOf = (imageFiles: readonly PhotoFile[]) => {
    const keep = rt.keepView
    rt.keepView = null
    if (!keep) return
    const at = imageFiles.findIndex(p => p.key === keep.key)
    if (at >= 0) set({ currentIndex: at })
    const still = new Set(imageFiles.map(p => p.key))
    set({ selectedKeys: new Set([...keep.selected].filter(k => still.has(k))) })
  }

  // The toast that ends a successful open.
  const reportOpened = (
    dirHandle: FolderPort,
    { imageFiles, unreadable, unsupported }: Awaited<ReturnType<typeof scanPhotos>>,
    quiet?: boolean
  ) => {
    const count = imageFiles.length
    if (count === 0) {
      // Nothing to sort: say why instead of announcing success and silently returning to the start screen.
      setError({ code: "toast.noSupportedPhotos", params: { name: dirHandle.name } })
      return
    }
    if (!quiet) {
      tell("success", "toast.projectLoaded", "file")
      const leftOut = summarizeLeftOut(unsupported)
      if (leftOut) tell("info", "toast.filesNotShown", "folder", leftOut)
    }
    if (unreadable > 0) tell("error", "toast.filesUnreadable", "file", { count: unreadable })
  }

  // A cancelled pick (AbortError) is silent; anything else is shown.
  const reportOpenFailure = (err: unknown) => {
    if (!(err instanceof Error) || err.name === "AbortError") return
    setError(err instanceof CoreError ? { code: err.code, params: err.params } : { code: "", text: err.message })
    tell("error", "toast.projectLoadFailed", "file")
  }

  // Opens the folder `pickDirectory` returns, replacing any open project.
  const openProject = async (pickDirectory: () => Promise<FolderPort>, opts?: { quiet?: boolean }) => {
    tell("loading", "toast.loadingProject", "file")

    try {
      const dirHandle = await pickDirectory()

      dropPreviousSession()

      rt.rootHandle = dirHandle
      set({ projectName: dirHandle.name })
      setProjectId(null)
      set({ isLoading: true, error: null, operations: [] })

      // === INIT DATABASE: Auto-create if not exists ===
      const dbState = await initProjectDatabase(dirHandle)
      rt.snapshots = { ...dbState.collectionSnapshots }
      const cachedMeta = dbState.metadataCache ?? {}
      rt.metadataCache = { ...cachedMeta }

      const scanned = await scanPhotos(dirHandle, cachedMeta)
      const { imageFiles } = scanned
      const cache = rt.metadataCache
      const nextMetaMap = await orderByCaptureDate(imageFiles, cache)

      set({ photos: imageFiles, metadataByKey: nextMetaMap })
      if (imageFiles.length > 0) rememberRecent(dirHandle, imageFiles.length)

      // Persist the freshly-extracted metadata so future opens are instant.
      // Fire-and-forget: the write is queued and its errors are handled inside.
      void updateDatabaseMetadata(dirHandle, cache)

      const restoredFolders = await restoreFolders(dirHandle, dbState.folders)
      set({ folders: restoredFolders })

      // The shared catalog: files that moved outside NATA are found again by fingerprint. Never blocks or fails the open.
      void runCatalogOpenSteps(dirHandle, restoredFolders)

      set({
        sortedPhotos: restoreSorted(dbState.sortedPhotos, restoredFolders),
        moveMode: dbState.moveMode,
        currentIndex: Math.min(dbState.currentIndex, Math.max(imageFiles.length - 1, 0)),
        operations: dbState.operations ?? []
      })
      keepViewOf(imageFiles)

      set({ isLoading: false })

      reportOpened(dirHandle, scanned, opts?.quiet)
    } catch (err) {
      reportOpenFailure(err)
      set({ isLoading: false })
    } finally {
      clearNotice()
    }
  }

  const openFolder = (folder: FolderPort | Promise<FolderPort>) => openProject(async () => folder)

  const openRecentProject = (id: string) =>
    openProject(async () => {
      const recent = await getRecentProject(id)
      if (!recent) throw new CoreError("toast.recentMissing")
      // Stored handles lose access between sessions; this runs inside the click that
      // opened the project, so the browser may show its permission prompt.
      const options = { mode: "readwrite" } as const
      if ((await recent.handle.queryPermission?.(options)) !== "granted") {
        if ((await recent.handle.requestPermission?.(options)) !== "granted") {
          throw new CoreError("toast.recentPermissionDenied")
        }
      }
      return recent.handle
    })

  return { openProject, openFolder, openRecentProject, setProjectId }
}
