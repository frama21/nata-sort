// FILE OPERATIONS: copy or move photos into a sort folder, one by one or in a batch.
import type { FolderPort } from "../../ports/index.ts"
import { MAX_UNDO, type MoveMode, type PhotoFile } from "../../project/index.ts"
import { updateDatabaseAfterOperation } from "../../db/index.ts"
import { applyAssign } from "../../files/index.ts"
import { BATCH_WITH_FAILED, NO_PINNED } from "../constants/index.ts"
import { errorMessage, selectSelectedIndices, selectVisible, stepVisible } from "../helpers/index.ts"
import type { AssignBatch, AssignResult, AssignTarget, SessionContext } from "../types/index.ts"
import type { createCatalogMovesService } from "./catalog-moves.service.ts"
import type { createCollectionSyncService } from "./collection-sync.service.ts"
import type { createNoticeService } from "./notice.service.ts"

/**
 * Copies or moves each photo into the target, one by one; a failure is recorded and does not stop the rest.
 * @param photos All the photos of the session.
 * @param indices The indices to sort.
 * @param target The sort folder.
 * @param mode Copy or cut.
 * @param root The project folder.
 * @param movedPaths Where each cut photo is now, by key.
 * @param onProgress Called after each photo with the done and total counts.
 * @returns What was done.
 */
const runBatch = async (
  photos: readonly PhotoFile[],
  indices: readonly number[],
  target: AssignTarget,
  mode: MoveMode,
  root: FolderPort,
  movedPaths: Readonly<Record<string, string>>,
  onProgress?: (done: number, total: number) => void
): Promise<AssignBatch> => {
  const batch: AssignBatch = {
    assignedDelta: {},
    handleUpdates: new Map(),
    ops: [],
    undoItems: [],
    catalogMoves: []
  }
  for (const idx of indices) {
    const photo = photos[idx]
    if (!photo) continue
    const op = { photoName: photo.name, folderId: target.id, folderName: target.name, mode }
    try {
      const { createdName, handle } = await applyAssign(photo, target.dirHandle, mode, root)
      batch.assignedDelta[photo.key] = target.id
      if (mode === "cut") {
        batch.handleUpdates.set(photo.key, handle)
        batch.catalogMoves.push({
          key: photo.key,
          from: movedPaths[photo.key] ?? photo.name,
          to: `${target.dirHandle.name}/${createdName}`,
          handle
        })
      }
      batch.ops.push({ ...op, success: true, timestamp: Date.now() })
      batch.undoItems.push({ photoKey: photo.key, photoName: photo.name, createdName, folderId: target.id, mode })
    } catch (err) {
      batch.ops.push({ ...op, success: false, error: errorMessage(err), timestamp: Date.now() })
    }
    onProgress?.(batch.ops.length, indices.length)
  }
  return batch
}

/**
 * Makes the assign service of a session.
 * @param ctx - What the services of the session share.
 * @param deps - The services it uses.
 * @param deps.notices - The notice service.
 * @param deps.collectionSync - The folder-collection service.
 * @param deps.catalogMoves - Follows the files a cut moves.
 * @returns The sorting actions.
 */
export const createAssignService = (
  ctx: SessionContext,
  deps: {
    notices: ReturnType<typeof createNoticeService>
    collectionSync: ReturnType<typeof createCollectionSyncService>
    catalogMoves: ReturnType<typeof createCatalogMovesService>
  }
) => {
  const { get, set, emit, rt } = ctx
  const { tell, clearNotice, setError } = deps.notices
  const { scheduleCollectionSync } = deps.collectionSync
  const { trackCatalogMoves } = deps.catalogMoves

  // The toast that closes a sort: one photo or a batch, done or failed.
  const announce = (ok: number, fail: number, total: number, firstName: string) => {
    const kind = ok > 0 ? "success" : "error"
    if (total === 1) {
      if (ok > 0) tell(kind, "toast.singleDone", "file", { name: firstName })
      else tell(kind, "toast.singleFail", "file")
    } else if (fail) tell(kind, BATCH_WITH_FAILED, "file", { ok, fail })
    else tell(kind, "toast.batchProcessed", "file", { ok })
  }

  // The loading toast while a sort runs: the count for a batch, the photo's name for a single one.
  const announceStart = (count: number, mode: MoveMode, name: string) => {
    if (count > 1) tell("loading", "toast.processingBatch", "file", { count })
    else tell("loading", mode === "cut" ? "toast.moving" : "toast.copying", "file", { name })
  }

  // Shared core for single sort and batch sort: copy/move each photo into
  // `target`, then apply ONE batched state update + ONE undo entry.
  const assignManyToTarget = async (
    requested: number[],
    target: AssignTarget,
    mode: MoveMode,
    opts: { advance: boolean; onProgress?: (done: number, total: number) => void }
  ): Promise<AssignResult> => {
    const root = rt.rootHandle
    const state = get()
    const { photos, currentIndex, movedPaths } = state
    const visible = selectVisible(state)
    // A photo already being sorted is skipped: key auto-repeat or a double-click would otherwise
    // run the same copy/move twice (a duplicate log entry, and a spurious failure when moving).
    const indices = requested.filter(i => photos[i] && !rt.sortingSet.has(photos[i].key))
    if (!root || indices.length === 0) return { ok: 0, failed: 0 }
    for (const i of indices) rt.sortingSet.add(photos[i].key)
    set({ sortingKeys: new Set(rt.sortingSet) })

    announceStart(indices.length, mode, photos[indices[0]]?.name ?? "")

    try {
      const { assignedDelta, handleUpdates, ops, undoItems, catalogMoves } = await runBatch(
        photos,
        indices,
        target,
        mode,
        root,
        movedPaths,
        opts.onProgress
      )

      const okCount = undoItems.length
      const failCount = ops.length - okCount
      trackCatalogMoves(root, catalogMoves)

      if (handleUpdates.size > 0) {
        set(s => ({
          photos: s.photos.map(p => (handleUpdates.has(p.key) ? { ...p, handle: handleUpdates.get(p.key)! } : p))
        }))
      }
      // Functional update + a merge-based DB write so overlapping assigns
      // (rapid keying + navigation) never clobber each other's mappings.
      set(s => ({ sortedPhotos: { ...s.sortedPhotos, ...assignedDelta } }))
      if (ops.length > 0) set(s => ({ operations: [...s.operations, ...ops] }))
      if (undoItems.length > 0) {
        set(s => ({
          undoStack: [...s.undoStack.slice(-(MAX_UNDO - 1)), { items: undoItems, anchorIndex: indices[0] }]
        }))
      }

      let newIndex = currentIndex
      // Stay on a photo that failed so the user sees it and can retry, rather than skipping past it.
      if (opts.advance && failCount === 0) {
        const last = indices.at(-1)!
        newIndex = stepVisible(visible, last, 1) ?? last
        set({ currentIndex: newIndex, pinned: NO_PINNED })
      }
      setError(failCount > 0 ? { code: "toast.processFailed", params: { count: failCount } } : null)

      await updateDatabaseAfterOperation(root, {
        sortedPatch: assignedDelta,
        currentIndex: newIndex,
        operations: ops,
        totalPhotos: photos.length
      })
      if (okCount > 0) scheduleCollectionSync(root)

      emit({ type: "haptic", kind: okCount > 0 ? "success" : "error" })
      announce(okCount, failCount, indices.length, photos[indices[0]]?.name ?? "")
      return { ok: okCount, failed: failCount }
    } catch (err) {
      console.warn("[Hook] assign failed:", err)
      tell("error", "toast.singleFail", "file")
      return { ok: 0, failed: indices.length }
    } finally {
      for (const i of indices) rt.sortingSet.delete(photos[i].key)
      set({ sortingKeys: new Set(rt.sortingSet) })
      clearNotice()
    }
  }

  // The sort folder and its directory for an id (the directory may be only in the handles kept here).
  const targetOf = (folderId: string) => {
    const folder = get().folders.find(f => f.id === folderId)
    const dirHandle = folder?.dirHandle || rt.folderDirHandles.get(folderId)
    return folder && dirHandle ? { id: folder.id, name: folder.name, dirHandle } : null
  }

  const assignPhotoToFolder = async (photoIndex: number, folderId: string) => {
    const target = targetOf(folderId)
    if (!target) {
      setError({ code: "toast.targetFolderNotFound" })
      return
    }
    await assignManyToTarget([photoIndex], target, get().moveMode, { advance: true })
  }

  const batchAssignToFolder = async (folderId: string) => {
    const target = targetOf(folderId)
    if (!target) {
      setError({ code: "toast.targetFolderNotFound" })
      return
    }
    const indices = selectSelectedIndices(get())
    if (indices.length === 0) return
    await assignManyToTarget(indices, target, get().moveMode, { advance: false })
    set({ selectedKeys: new Set() })
    rt.selectionAnchor = null
  }

  const sortPhotosTo = async (
    keys: readonly string[],
    folderId: string,
    mode: MoveMode,
    onProgress?: (done: number, total: number) => void
  ): Promise<AssignResult> => {
    const target = targetOf(folderId)
    if (!target) {
      setError({ code: "toast.targetFolderNotFound" })
      return { ok: 0, failed: keys.length }
    }
    const wanted = new Set(keys)
    const indices = get().photos.flatMap((p, i) => (wanted.has(p.key) ? [i] : []))
    return assignManyToTarget(indices, target, mode, { advance: false, onProgress })
  }

  return { assignPhotoToFolder, batchAssignToFolder, sortPhotosTo }
}
