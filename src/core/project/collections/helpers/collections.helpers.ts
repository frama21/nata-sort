// What another app changed in the folder collections, worked out from the catalog (pure). Writing the collections
// and applying a plan to the disk are in the collections stores.
import type { Catalog } from "../../catalog/index.ts"
import { validateFolderName } from "../../folders/index.ts"
import type { CollectionPlan, CollectionSnapshot } from "../types/index.ts"

/**
 * Number of changes the plan applies (a rename that cannot be done does not count).
 * @param p The plan.
 * @returns The count.
 */
export const planSize = (p: CollectionPlan): number =>
  p.renames.filter(r => !r.conflict).length + p.removed.length + p.adds.length + p.removals.length

/**
 * Whether a path is directly in a folder (not in a subfolder).
 * @param path The path relative to the project folder.
 * @param folder The folder name.
 * @returns True when the file is one of the folder's own.
 */
export const inFolder = (path: string, folder: string) =>
  path.startsWith(`${folder}/`) && !path.slice(folder.length + 1).includes("/")

/**
 * The entry id of every path in a catalog.
 * @param c The catalog.
 * @returns The ids by path.
 */
export const idByPath = (c: Catalog) => new Map(Object.entries(c.files).map(([id, f]) => [f.path, id]))

/**
 * Compares the catalog with what NATA last wrote for each folder (pure). A folder with no snapshot was never
 * written: nothing to follow (its collection is written from the directory). A file put in the directory from
 * outside is neither in the snapshot nor taken out of the collection, so it stays a member.
 * @param c The catalog.
 * @param folders The sort folders (id and directory name).
 * @param snapshots What NATA last wrote, by folder id.
 * @returns What to apply to the disk.
 */
export const planCollectionSync = (
  c: Catalog,
  folders: readonly { id: string; name: string }[],
  snapshots: Readonly<Record<string, CollectionSnapshot>>
): CollectionPlan => {
  const plan: CollectionPlan = { renames: [], removed: [], adds: [], removals: [] }
  for (const folder of folders) {
    const snap = snapshots[folder.id]
    if (!snap) continue
    const k = c.collections.find(x => x.id === folder.id)
    if (!k) {
      plan.removed.push({ folderId: folder.id, name: folder.name })
      continue
    }
    if (k.name !== folder.name) {
      const valid = validateFolderName(k.name)
      const taken = folders.some(f => f.id !== folder.id && f.name.toLowerCase() === k.name.trim().toLowerCase())
      plan.renames.push({
        folderId: folder.id,
        from: folder.name,
        to: valid.ok ? valid.name : k.name,
        conflict: !valid.ok ? valid.code : taken ? "exists" : null,
        ...(!valid.ok && valid.params ? { conflictParams: valid.params } : {})
      })
    }
    const before = new Set(snap.fileIds)
    const now = new Set(k.fileIds)
    for (const id of k.fileIds) {
      const f = c.files[id]
      if (before.has(id) || !f || f.missing || inFolder(f.path, folder.name)) continue
      plan.adds.push({ folderId: folder.id, fileId: id, path: f.path })
    }
    for (const id of snap.fileIds) {
      const f = c.files[id]
      if (now.has(id) || !f || !inFolder(f.path, folder.name)) continue
      plan.removals.push({ folderId: folder.id, fileId: id, path: f.path })
    }
  }
  return plan
}
