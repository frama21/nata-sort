// FOLDER COLLECTIONS: each sort folder's collection in the shared catalog follows its directory.
import { syncFolderCollections } from "../../collections/index.ts"
import { updateDatabaseCollections } from "../../db/index.ts"
import type { FolderPort } from "../../ports/index.ts"
import { COLLECTION_SYNC_DELAY_MS } from "../constants/index.ts"
import type { SessionContext } from "../types/index.ts"
import type { createNoticeService } from "./notice.service.ts"

/**
 * Makes the folder-collection service of a session. It also registers the watchers that keep `foldersNow` and start
 * the collections once the catalog ambiguities are answered.
 * @param ctx - What the services of the session share.
 * @param deps - The notice service.
 * @param deps.notice - Tells why the catalog was not changed.
 * @returns Writing the collections now, soon, or never.
 */
export const createCollectionSyncService = (
  ctx: SessionContext,
  deps: { notice: ReturnType<typeof createNoticeService>["notice"] }
) => {
  const { watch, rt } = ctx
  const { notice } = deps

  watch(
    s => [s.folders],
    ({ folders }) => {
      rt.foldersNow = folders
    }
  )
  watch(
    s => [s.catalogAmbiguities],
    ({ catalogAmbiguities }) => {
      if (catalogAmbiguities.length > 0 || !rt.collectionStart) return
      const start = rt.collectionStart
      rt.collectionStart = null
      void start()
    }
  )

  const runCollectionSync = async (root: FolderPort) => {
    if (!rt.collectionsReady || rt.rootHandle !== root) return
    await rt.catalogMoves // a cut's entry must have its new path before the folder is listed
    const removedIds = [...rt.removedCollections]
    const dropped = [...rt.dropPaths]
    rt.removedCollections.clear()
    rt.dropPaths.clear()
    const folderRefs = rt.foldersNow.flatMap(f =>
      f.dirHandle ? [{ id: f.id, name: f.name, dirHandle: f.dirHandle }] : []
    )
    rt.collectionRunning = true
    try {
      const { result, snapshots: written } = await syncFolderCollections(root, folderRefs, {
        removedIds,
        dropPaths: dropped
      })
      if (rt.rootHandle !== root) return
      notice(result)
      if (result !== "written") return
      const next = { ...rt.snapshots, ...written }
      for (const id of removedIds) delete next[id]
      rt.snapshots = next
      await updateDatabaseCollections(root, next)
    } finally {
      rt.collectionRunning = false
    }
  }
  // Quick sorts in a row are written once.
  const cancelCollectionSync = () => {
    clearTimeout(rt.collectionTimer)
    rt.collectionTimer = undefined
  }
  const scheduleCollectionSync = (root: FolderPort) => {
    clearTimeout(rt.collectionTimer)
    rt.collectionTimer = setTimeout(() => {
      rt.collectionTimer = undefined
      void runCollectionSync(root)
    }, COLLECTION_SYNC_DELAY_MS)
  }

  return { runCollectionSync, cancelCollectionSync, scheduleCollectionSync }
}
