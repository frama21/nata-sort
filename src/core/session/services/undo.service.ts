// UNDO: the last sort is taken back (the copies deleted, the cut files moved home).
import type { FileHandlePort, FolderPort } from "../../ports/index.ts"
import { type SortedMapping } from "../../project/index.ts"
import { updateDatabaseAfterOperation } from "../../db/index.ts"
import { moveFileHandle } from "../../files/index.ts"
import type { Move, SessionContext } from "../types/index.ts"
import type { createCatalogMovesService } from "./catalog-moves.service.ts"
import type { createCollectionSyncService } from "./collection-sync.service.ts"
import type { createNoticeService } from "./notice.service.ts"

/**
 * Makes the undo service of a session.
 * @param ctx - What the services of the session share.
 * @param deps - The services it uses.
 * @param deps.notices - The notice service.
 * @param deps.collectionSync - The folder-collection service.
 * @param deps.catalogMoves - Follows the files a cut gives back.
 * @returns The undo action.
 */
export const createUndoService = (
  ctx: SessionContext,
  deps: {
    notices: ReturnType<typeof createNoticeService>
    collectionSync: ReturnType<typeof createCollectionSyncService>
    catalogMoves: ReturnType<typeof createCatalogMovesService>
  }
) => {
  const { get, set, rt } = ctx
  const { tell, clearNotice, setError } = deps.notices
  const { scheduleCollectionSync } = deps.collectionSync
  const { trackCatalogMoves } = deps.catalogMoves

  const undoLastOperation = async (): Promise<boolean> => {
    const { undoStack, folders, photos } = get()
    const entry = undoStack[undoStack.length - 1]
    const root = rt.rootHandle
    // A second Ctrl+Z while one is in flight would undo the same entry twice.
    if (!entry || !root || rt.undoing) return false
    rt.undoing = true

    tell("loading", "toast.undoing", "file")

    try {
      const removedKeys: string[] = []
      const handleUpdates = new Map<string, FileHandlePort>()
      const catalogMovesNow: Move[] = []
      let failed = 0

      // Reverse order so collision-suffixed names unwind cleanly.
      for (const item of entry.items.toReversed()) {
        // A step of a removed folder is dropped with the folder, so its directory is always known here.
        const targetDir = folders.find(f => f.id === item.folderId)?.dirHandle as FolderPort
        try {
          if (item.mode === "cut") {
            const movedHandle = await targetDir.getFileHandle(item.createdName)
            await moveFileHandle(movedHandle, root, item.photoName, targetDir, item.createdName)
            const restored = await root.getFileHandle(item.photoName)
            handleUpdates.set(item.photoKey, restored)
            catalogMovesNow.push({
              key: item.photoKey,
              from: `${targetDir.name}/${item.createdName}`,
              to: item.photoName,
              handle: restored
            })
          } else {
            // Copy: just delete the duplicate that was created (and the catalog entry made for it).
            await targetDir.removeEntry(item.createdName)
            rt.dropPaths.add(`${targetDir.name}/${item.createdName}`)
          }
          removedKeys.push(item.photoKey)
        } catch (err) {
          console.warn("[Hook] undo item failed:", err)
          failed++
        }
      }

      trackCatalogMoves(root, catalogMovesNow)
      if (handleUpdates.size > 0) {
        set(s => ({
          photos: s.photos.map(p => (handleUpdates.has(p.key) ? { ...p, handle: handleUpdates.get(p.key)! } : p))
        }))
      }
      const removedSet = new Set(removedKeys)
      set(s => {
        const next: SortedMapping = {}
        for (const [k, v] of Object.entries(s.sortedPhotos)) if (!removedSet.has(k)) next[k] = v
        return { sortedPhotos: next }
      })
      set(s => ({ undoStack: s.undoStack.slice(0, -1) }))
      set({ currentIndex: Math.min(entry.anchorIndex, Math.max(photos.length - 1, 0)) })
      setError(failed > 0 ? { code: "toast.undoPartialFail", params: { count: failed } } : null)

      await updateDatabaseAfterOperation(root, {
        removedKeys,
        currentIndex: entry.anchorIndex,
        totalPhotos: photos.length
      })
      scheduleCollectionSync(root)

      if (entry.items.length > 1) tell("success", "toast.undoBatch", "file", { count: entry.items.length })
      else tell("success", "toast.undoSingle", "file", { name: entry.items[0]?.photoName ?? "" })
      return true
    } catch (err) {
      console.warn("[Hook] undo failed:", err)
      tell("error", "toast.undoFailed", "file")
      return false
    } finally {
      rt.undoing = false
      clearNotice()
    }
  }

  return { undoLastOperation }
}
