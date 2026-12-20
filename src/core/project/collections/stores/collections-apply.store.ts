// Makes the disk follow what another app changed in the folder collections (design-system/foundations/Katalog.mdx,
// "Koleksi folder NATA"), after the user confirmed the plan. It writes the catalog paths of the files it moved,
// through the catalog queue, so it sits with the stores.
import { fullHash, updateCatalog } from "../../catalog/index.ts"
import { getUniqueFileName, moveFileHandle, writeFileTo } from "../../files/index.ts"
import type { FolderPort } from "../../../ports/index.ts"
import type { MoveMode } from "../../types/index.ts"
import { exists, fileAt, listMedia, renameDir } from "../services/index.ts"
import type { ApplyResult, CollectionPlan, FolderRef } from "../types/index.ts"

/**
 * Makes the disk follow another app's changes to the folder collections. Never overwrites a file; a copy taken out
 * of a collection is deleted only when its original (same full hash) is at the root, otherwise it is moved there.
 * One failed item does not stop the others. The catalog paths of moved files follow them.
 * @param root The project folder.
 * @param plan From `planCollectionSync`.
 * @param folders The sort folders.
 * @param mode Copy or cut, for files added to a collection.
 * @returns What changed.
 */
export const applyCollectionPlan = async (
  root: FolderPort,
  plan: CollectionPlan,
  folders: readonly FolderRef[],
  mode: MoveMode
): Promise<ApplyResult> => {
  const out: ApplyResult = { failed: 0, renamed: {}, removedFolderIds: [], sorted: {}, unsorted: [] }
  const removed = new Set(plan.removed.map(r => r.folderId))
  out.removedFolderIds = [...removed]
  const current = new Map(folders.map(f => [f.id, { name: f.name, dir: f.dirHandle }]))
  const prefixes: { from: string; to: string }[] = []
  const moves: { from: string; to: string }[] = []
  const dropPaths: string[] = []

  for (const r of plan.renames) {
    if (r.conflict || removed.has(r.folderId)) continue
    const f = current.get(r.folderId)
    if (!f) continue
    try {
      if (await exists(root, r.to)) throw new Error(`"${r.to}" exists`)
      const dir = await renameDir(root, f.dir, r.to)
      current.set(r.folderId, { name: r.to, dir })
      out.renamed[r.folderId] = { name: r.to, dirHandle: dir }
      prefixes.push({ from: `${r.from}/`, to: `${r.to}/` })
    } catch (err) {
      console.warn("[Catalog] could not rename a folder:", err)
      out.failed++
    }
  }
  const follow = (path: string) => {
    const p = prefixes.find(x => path.startsWith(x.from))
    return p ? p.to + path.slice(p.from.length) : path
  }

  let rootFiles: { name: string; file: File }[] | null = null
  for (const r of plan.removals) {
    if (removed.has(r.folderId)) continue
    const f = current.get(r.folderId)!
    const name = r.path.slice(r.path.indexOf("/") + 1)
    try {
      const file = await (await f.dir.getFileHandle(name)).getFile()
      rootFiles ??= await listMedia(root)
      const hash = await fullHash(file)
      let original: string | null = null
      for (const c of rootFiles.filter(x => x.file.size === file.size)) {
        if ((await fullHash(c.file)) === hash) {
          original = c.name
          break
        }
      }
      if (original) {
        await f.dir.removeEntry(name)
        dropPaths.push(`${f.name}/${name}`)
        out.unsorted.push({ key: original, folderId: r.folderId })
      } else {
        const back = await getUniqueFileName(root, name)
        await moveFileHandle(await f.dir.getFileHandle(name), root, back, f.dir, name)
        moves.push({ from: `${f.name}/${name}`, to: back })
        out.unsorted.push({ key: back, folderId: r.folderId })
      }
    } catch (err) {
      console.warn("[Catalog] could not take a file out of a folder:", err)
      out.failed++
    }
  }

  for (const a of plan.adds) {
    if (removed.has(a.folderId)) continue
    const f = current.get(a.folderId)!
    const path = follow(a.path)
    try {
      const src = await fileAt(root, path)
      const created = await getUniqueFileName(f.dir, src.name)
      if (mode === "cut") {
        await moveFileHandle(src.handle, f.dir, created, src.dir, src.name)
        moves.push({ from: path, to: `${f.name}/${created}` })
      } else {
        await writeFileTo(f.dir, created, await src.handle.getFile())
      }
      if (!path.includes("/")) out.sorted[path] = a.folderId
    } catch (err) {
      console.warn("[Catalog] could not add a file to a folder:", err)
      out.failed++
    }
  }

  if (prefixes.length + moves.length + dropPaths.length > 0) {
    try {
      await updateCatalog(root, c => {
        const drop = new Set(dropPaths)
        for (const [id, e] of Object.entries(c.files)) {
          if (drop.has(e.path)) {
            delete c.files[id]
            continue
          }
          e.path = follow(e.path)
          const m = moves.find(x => x.from === e.path)
          if (m) e.path = m.to
        }
        for (const k of c.collections)
          if (k.fileIds.some(id => !c.files[id])) k.fileIds = k.fileIds.filter(id => c.files[id])
        return c
      })
    } catch (err) {
      console.warn("[Catalog] could not update the catalog paths:", err)
    }
  }
  return out
}
