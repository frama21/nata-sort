// The SHARED CATALOG as the session reads it: on open (and again after a damaged catalog is repaired), when another
// app changes it, and when the user answers what it could not decide alone.
import type { FolderPort } from "../../ports/index.ts"
import { type SortFolder } from "../../project/index.ts"
import {
  loadMarks,
  marksOf,
  readCatalog,
  reconcileOnOpen,
  recoverCatalog,
  resolveAmbiguity
} from "../../catalog/index.ts"
import { planCollectionSync, planSize } from "../../collections/index.ts"
import { APP_NAME } from "../constants/index.ts"
import type { SessionContext } from "../types/index.ts"
import type { createCollectionSyncService } from "./collection-sync.service.ts"
import type { createNoticeService } from "./notice.service.ts"

/**
 * Makes the catalog service of a session.
 * @param ctx - What the services of the session share.
 * @param deps - The services it uses.
 * @param deps.notice - The notice service.
 * @param deps.collectionSync - The folder-collection service.
 * @returns What opens, repairs, follows and answers the shared catalog.
 */
export const createCatalogSyncService = (
  ctx: SessionContext,
  deps: {
    notice: ReturnType<typeof createNoticeService>
    collectionSync: ReturnType<typeof createCollectionSyncService>
  }
) => {
  const { set, rt } = ctx
  const { tell, notice } = deps.notice
  const { runCollectionSync } = deps.collectionSync
  /** Revision of the shared catalog when this project last read it (to tell when another app wrote). */
  let catalogRevision = 0

  // Reconciles the catalog with the folder (`dirHandle`, with the sort folders as restored), loads the marks, and starts
  // the folder collections (or asks about another app's changes to them). Never blocks or fails the open.
  const runCatalogOpenSteps = (dirHandle: FolderPort, sortFolders: SortFolder[]) =>
    reconcileOnOpen(
      dirHandle,
      sortFolders.flatMap(f => (f.dirHandle ? [f.dirHandle] : []))
    )
      .then(r => {
        notice(r.status)
        if (rt.rootHandle !== dirHandle) return
        set({
          catalogAmbiguities: r.ambiguous,
          catalogWritable: r.status !== "readonly" && r.status !== "corrupt"
        })
        if (r.status === "valid" || r.status === "readonly")
          void loadMarks(dirHandle).then(m => rt.rootHandle === dirHandle && set({ marksByPath: m }))
        if (r.status === "readonly" || r.status === "corrupt") return
        const start = () =>
          readCatalog(dirHandle).then(read => {
            if (rt.rootHandle !== dirHandle) return
            catalogRevision = read.catalog?.revision ?? 0
            // Another app's changes to the folder collections are applied (or the project closed) before
            // NATA writes them again; without any, the collections are written from the directories.
            const plan = read.catalog ? planCollectionSync(read.catalog, sortFolders, rt.snapshots) : null
            if (plan && planSize(plan) + plan.renames.length > 0) {
              set({ collectionPlan: plan })
              return
            }
            rt.collectionsReady = true
            if (sortFolders.length > 0) void runCollectionSync(dirHandle)
          })
        // Which file an entry is decides where the collections' files are: after the ambiguities.
        if (r.ambiguous.length > 0) rt.collectionStart = start
        else return start()
      })
      .catch(err => console.warn("[Catalog] could not read the catalog:", err))

  /** Repairs a damaged catalog (restore from backup or start anew), then runs the open-time steps again. */
  const recoverDamagedCatalog = async () => {
    const root = rt.rootHandle
    if (!root) return
    try {
      const how = await recoverCatalog(root)
      if (rt.rootHandle !== root) return
      set({ catalogDamage: null })
      rt.collectionsReady = false
      rt.catalogNoticeShown = false
      await runCatalogOpenSteps(root, rt.foldersNow)
      if (how !== "ok")
        tell("success", how === "restored" ? "toast.catalogRestored" : "toast.catalogStarted", "folder")
    } catch (err) {
      console.warn("[Catalog] could not repair the catalog:", err)
      tell("error", "toast.catalogRecoverFailed", "folder")
    }
  }
  const dismissCatalogDamage = () =>
    set(s => ({ catalogDamage: s.catalogDamage ? { ...s.catalogDamage, hidden: true } : s.catalogDamage }))

  // FOLLOW ANOTHER APP: the catalog is read again when the window comes back.
  const followCatalog = async () => {
    const root = rt.rootHandle
    if (!root || !rt.collectionsReady) return
    try {
      const read = await readCatalog(root)
      if (rt.rootHandle !== root) return
      if (read.status === "corrupt" || read.status === "readonly") return notice(read.status)
      if (!read.catalog) return
      set({ marksByPath: marksOf(read.catalog) })
      const { revision, writer } = read.catalog
      if (revision > catalogRevision && writer.app !== "nata-sort")
        tell("info", "toast.catalogUpdatedBy", "folder", { app: APP_NAME[writer.app] })
      catalogRevision = revision
      // Folder collections another app changed: the required dialog (not while NATA's own write is in flight).
      if (rt.collectionRunning || rt.collectionTimer !== undefined) return
      const plan = planCollectionSync(read.catalog, rt.foldersNow, rt.snapshots)
      if (planSize(plan) + plan.renames.length > 0) set(s => ({ collectionPlan: s.collectionPlan ?? plan }))
    } catch (err) {
      console.warn("[Catalog] could not follow the catalog:", err)
    }
  }

  const resolveCatalogAmbiguity = async (id: string, path: string | null) => {
    const root = rt.rootHandle
    set(s => ({ catalogAmbiguities: s.catalogAmbiguities.filter(a => a.id !== id) }))
    if (!root) return
    try {
      notice(await resolveAmbiguity(root, id, path))
    } catch (err) {
      console.warn("[Catalog] could not save the choice:", err)
      notice("failed")
    }
  }

  const deferCatalogAmbiguities = () => set({ catalogAmbiguities: [] })

  return {
    runCatalogOpenSteps,
    recoverDamagedCatalog,
    dismissCatalogDamage,
    followCatalog,
    resolveCatalogAmbiguity,
    deferCatalogAmbiguities
  }
}
