// Another app's changes to the folder collections: the disk follows them, then the project is read again.
import { applyCollectionPlan } from "../../collections/index.ts"
import { updateDatabaseAfterOperation, updateDatabaseFolders } from "../../db/index.ts"
import type { SessionContext } from "../types/index.ts"
import type { createCollectionSyncService } from "./collection-sync.service.ts"
import type { createNoticeService } from "./notice.service.ts"
import type { createProjectOpenService } from "./project-open.service.ts"

/**
 * Makes the collection-apply service of a session.
 * @param ctx - What the services of the session share.
 * @param deps - The services it uses.
 * @param deps.notices - The notice service.
 * @param deps.collectionSync - The folder-collection service.
 * @param deps.projectOpen - Opens a project (to read it again).
 * @returns The action that applies the changes.
 */
export const createCollectionApplyService = (
  ctx: SessionContext,
  deps: {
    notices: ReturnType<typeof createNoticeService>
    collectionSync: ReturnType<typeof createCollectionSyncService>
    projectOpen: ReturnType<typeof createProjectOpenService>
  }
) => {
  const { get, set, rt } = ctx
  const { tell, clearNotice } = deps.notices
  const { runCollectionSync } = deps.collectionSync
  const { openProject } = deps.projectOpen

  const applyCollectionChanges = async () => {
    const root = rt.rootHandle
    const { collectionPlan: plan, folders, moveMode, sortedPhotos, currentIndex, photos } = get()
    if (!root || !plan) return
    set({ collectionPlan: null })
    tell("loading", "toast.collectionsApplying", "folder")
    let failed = 0
    try {
      const refs = folders.flatMap(f => (f.dirHandle ? [{ id: f.id, name: f.name, dirHandle: f.dirHandle }] : []))
      const res = await applyCollectionPlan(root, plan, refs, moveMode)
      failed = res.failed
      const nextFolders = folders
        .filter(f => !res.removedFolderIds.includes(f.id))
        .map(f => (res.renamed[f.id] ? { ...f, ...res.renamed[f.id] } : f))
      await updateDatabaseFolders(root, nextFolders)
      await updateDatabaseAfterOperation(root, {
        sortedPatch: res.sorted,
        removedKeys: res.unsorted.filter(u => sortedPhotos[u.key] === u.folderId).map(u => u.key),
        currentIndex,
        totalPhotos: photos.length
      })
      // The collections are written from the directories as they are now, before the project is read again.
      rt.foldersNow = nextFolders
      for (const id of res.removedFolderIds) rt.removedCollections.add(id)
      rt.collectionsReady = true
      await runCollectionSync(root)
    } catch (err) {
      console.warn("[Catalog] could not apply the collection changes:", err)
      failed++
    } finally {
      clearNotice()
    }
    await openProject(async () => root)
    if (failed > 0) tell("error", "toast.collectionsPartial", "folder", { count: failed })
    else tell("success", "toast.collectionsApplied", "folder")
  }

  return { applyCollectionChanges }
}
