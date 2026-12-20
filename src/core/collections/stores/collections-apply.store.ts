// Makes the disk follow what another app changed in the folder collections (design-system/foundations/Katalog.mdx,
// "Koleksi folder NATA"), after the user confirmed the plan. It writes the catalog paths of the files it moved,
// through the catalog queue, so it sits with the stores.
import { fullHash, updateCatalog } from "../../catalog/index.ts"
import { getUniqueFileName, moveFileHandle, writeFileTo } from "../../files/index.ts"
import type { FolderPort } from "../../ports/index.ts"
import type { MoveMode } from "../../project/index.ts"
import { exists, fileAt, listMedia, renameDir } from "../services/index.ts"
import type { ApplyResult, ApplyState, CollectionPlan, FolderRef } from "../types/index.ts"

const follow = (st: ApplyState, path: string) => {
  const p = st.prefixes.find(x => path.startsWith(x.from))
  return p ? p.to + path.slice(p.from.length) : path
}

const applyRenames = async (st: ApplyState, plan: CollectionPlan) => {
  for (const r of plan.renames) {
    if (r.conflict || st.removed.has(r.folderId)) continue
    const f = st.current.get(r.folderId)
    if (!f) continue
    try {
      if (await exists(st.root, r.to)) throw new Error(`"${r.to}" exists`)
      const dir = await renameDir(st.root, f.dir, r.to)
      st.current.set(r.folderId, { name: r.to, dir })
      st.out.renamed[r.folderId] = { name: r.to, dirHandle: dir }
      st.prefixes.push({ from: `${r.from}/`, to: `${r.to}/` })
    } catch (err) {
      console.warn("[Catalog] could not rename a folder:", err)
      st.out.failed++
    }
  }
}

/**
 * The root file that is the same as `file` (same size and full hash), if any.
 * @param rootFiles The media at the project root.
 * @param file The file taken out of a folder.
 * @returns The name of the original at the root, or null.
 */
const findOriginal = async (rootFiles: { name: string; file: File }[], file: File): Promise<string | null> => {
  const hash = await fullHash(file)
  for (const c of rootFiles.filter(x => x.file.size === file.size)) {
    if ((await fullHash(c.file)) === hash) return c.name
  }
  return null
}

const applyRemovals = async (st: ApplyState, plan: CollectionPlan) => {
  let rootFiles: { name: string; file: File }[] | null = null
  for (const r of plan.removals) {
    if (st.removed.has(r.folderId)) continue
    const f = st.current.get(r.folderId)!
    const name = r.path.slice(r.path.indexOf("/") + 1)
    try {
      const file = await (await f.dir.getFileHandle(name)).getFile()
      rootFiles ??= await listMedia(st.root)
      const original = await findOriginal(rootFiles, file)
      if (original) {
        await f.dir.removeEntry(name)
        st.dropPaths.push(`${f.name}/${name}`)
        st.out.unsorted.push({ key: original, folderId: r.folderId })
      } else {
        const back = await getUniqueFileName(st.root, name)
        await moveFileHandle(await f.dir.getFileHandle(name), st.root, back, f.dir, name)
        st.moves.push({ from: `${f.name}/${name}`, to: back })
        st.out.unsorted.push({ key: back, folderId: r.folderId })
      }
    } catch (err) {
      console.warn("[Catalog] could not take a file out of a folder:", err)
      st.out.failed++
    }
  }
}

const applyAdds = async (st: ApplyState, plan: CollectionPlan, mode: MoveMode) => {
  for (const a of plan.adds) {
    if (st.removed.has(a.folderId)) continue
    const f = st.current.get(a.folderId)!
    const path = follow(st, a.path)
    try {
      const src = await fileAt(st.root, path)
      const created = await getUniqueFileName(f.dir, src.name)
      if (mode === "cut") {
        await moveFileHandle(src.handle, f.dir, created, src.dir, src.name)
        st.moves.push({ from: path, to: `${f.name}/${created}` })
      } else {
        await writeFileTo(f.dir, created, await src.handle.getFile())
      }
      if (!path.includes("/")) st.out.sorted[path] = a.folderId
    } catch (err) {
      console.warn("[Catalog] could not add a file to a folder:", err)
      st.out.failed++
    }
  }
}

/**
 * Makes the catalog paths follow the renamed folders and moved files, and drops the entries of deleted copies.
 * @param st What the earlier steps did.
 */
const followInCatalog = async (st: ApplyState) => {
  try {
    await updateCatalog(st.root, c => {
      const drop = new Set(st.dropPaths)
      for (const [id, e] of Object.entries(c.files)) {
        if (drop.has(e.path)) {
          delete c.files[id]
          continue
        }
        e.path = follow(st, e.path)
        const m = st.moves.find(x => x.from === e.path)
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
  const removed = new Set(plan.removed.map(r => r.folderId))
  const st: ApplyState = {
    root,
    out: { failed: 0, renamed: {}, removedFolderIds: [...removed], sorted: {}, unsorted: [] },
    removed,
    current: new Map(folders.map(f => [f.id, { name: f.name, dir: f.dirHandle }])),
    prefixes: [],
    moves: [],
    dropPaths: []
  }
  await applyRenames(st, plan)
  await applyRemovals(st, plan)
  await applyAdds(st, plan, mode)
  if (st.prefixes.length + st.moves.length + st.dropPaths.length > 0) await followInCatalog(st)
  return st.out
}
