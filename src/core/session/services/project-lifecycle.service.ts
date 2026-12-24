// The life of an open project: a database changed outside NATA, the window coming back, the name, the move mode, and
// closing.
import type { FolderPort } from "../../ports/index.ts"
import { pendingSaves, type MoveMode } from "../../project/index.ts"
import { acceptDbOnDisk, dbChangedOutside, holdDbAutosave, updateDatabaseMode } from "../../db/index.ts"
import { renameRecentProject, saveRecentProject } from "../../recent/index.ts"
import type { SessionContext } from "../types/index.ts"
import type { createCatalogSyncService } from "./catalog-sync.service.ts"
import type { createCollectionSyncService } from "./collection-sync.service.ts"
import type { createMetadataService } from "./metadata.service.ts"
import type { createNoticeService } from "./notice.service.ts"
import type { createProjectOpenService } from "./project-open.service.ts"
import type { createRawPreviewService } from "./raw-preview.service.ts"

/**
 * Makes the project-lifecycle service of a session.
 * @param ctx - What the services of the session share.
 * @param deps - The services it uses.
 * @param deps.notices - The notice service.
 * @param deps.projectOpen - Opens a project (to read it again).
 * @param deps.catalogSync - Follows the shared catalog.
 * @param deps.collectionSync - The folder-collection service.
 * @param deps.rawPreview - Lets the previews go.
 * @param deps.metadata - Writes the pending metadata.
 * @returns What happens to a project once it is open.
 */
export const createProjectLifecycleService = (
  ctx: SessionContext,
  deps: {
    notices: ReturnType<typeof createNoticeService>
    projectOpen: ReturnType<typeof createProjectOpenService>
    catalogSync: ReturnType<typeof createCatalogSyncService>
    collectionSync: ReturnType<typeof createCollectionSyncService>
    rawPreview: ReturnType<typeof createRawPreviewService>
    metadata: ReturnType<typeof createMetadataService>
  }
) => {
  const { get, set, rt } = ctx
  const { tell } = deps.notices
  const { openProject, setProjectId } = deps.projectOpen
  const { followCatalog } = deps.catalogSync
  const { cancelCollectionSync } = deps.collectionSync
  const { revokeAllUrls } = deps.rawPreview
  const { flushMetadata } = deps.metadata

  // === DATABASE CHANGED OUTSIDE NATA: checked when the window comes back ===
  // NATA writes the database at once on every action, so "unsaved changes" means a write in flight; then the user
  // chooses (banner). Only writes the user can see count (see `mutateDatabase`): the silent metadata cache write is
  // paused while the banner is up (`holdDbAutosave`) and is read from the photos again on demand. Otherwise the
  // project is read again in place, on the same photo, with an info toast.
  const reloadInPlace = async (root: FolderPort) => {
    const { photos: ps, currentIndex: at, selectedKeys: selected } = get()
    rt.keepView = { key: ps[at]?.key, selected }
    await openProject(async () => root, { quiet: true })
    rt.keepView = null
    tell("info", "toast.projectChangedOutside", "folder")
  }

  const checkDatabase = async () => {
    const root = rt.rootHandle
    if (!root || get().externalChange) return
    if (!(await dbChangedOutside(root)) || rt.rootHandle !== root || get().externalChange) return
    const unsaved = pendingSaves() > 0 || rt.sortingSet.size > 0 || rt.undoing
    if (unsaved) {
      holdDbAutosave(true)
      set({ externalChange: true })
      return
    }
    await reloadInPlace(root)
  }

  const windowFocused = async () => {
    await Promise.all([followCatalog(), checkDatabase()])
  }

  const reloadExternal = async () => {
    const root = rt.rootHandle
    set({ externalChange: false })
    holdDbAutosave(false)
    if (root) await reloadInPlace(root)
  }

  const keepMine = async () => {
    const root = rt.rootHandle
    set({ externalChange: false })
    holdDbAutosave(false)
    if (root) await acceptDbOnDisk(root)
  }

  // === RENAME PROJECT: the name in the recent list, and in the top bar; the folder on disk keeps its own ===
  const renameProject = async (name: string) => {
    const id = get().projectId
    const renamed = id ? await renameRecentProject(id, name) : undefined
    if (!renamed) return false
    set({ projectName: renamed.name })
    return true
  }

  // === CLOSE PROJECT: drop the session; progress is already in the project DB ===
  const closeProject = () => {
    flushMetadata()
    const handle = rt.rootHandle
    if (handle) void saveRecentProject(handle, get().photos.length)

    revokeAllUrls()
    rt.rawDecodeQueue.clear()
    rt.failedRawDecodes.clear()
    set({ rawFailedKeys: new Set(), rawUnsupportedKeys: new Set() })
    rt.metaQueue.clear()
    rt.rawDimsDone.clear()
    rt.metadataCache = {}
    rt.folderDirHandles.clear()
    rt.rootHandle = null
    rt.selectionAnchor = null
    cancelCollectionSync()
    rt.collectionsReady = false
    rt.collectionStart = null
    set({
      collectionPlan: null,
      catalogAmbiguities: [],
      marksByPath: new Map(),
      movedPaths: {},
      externalChange: false
    })
    holdDbAutosave(false)

    set({
      photos: [],
      currentIndex: 0,
      folders: [],
      sortedPhotos: {},
      moveMode: "copy",
      operations: [],
      undoStack: [],
      selectedKeys: new Set(),
      metadataByKey: new Map(),
      isDecodingRaw: false,
      error: null,
      projectName: null
    })
    setProjectId(null)
  }

  const setMoveMode = async (mode: MoveMode) => {
    set({ moveMode: mode })
    if (rt.rootHandle) {
      await updateDatabaseMode(rt.rootHandle, mode)
    }
  }

  return { windowFocused, reloadExternal, keepMine, renameProject, closeProject, setMoveMode }
}
