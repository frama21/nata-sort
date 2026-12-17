// Each sort folder is a collection in the shared catalog (design-system/foundations/Katalog.mdx, "Koleksi folder
// NATA"): the collection's id is the folder's id and its members are the files in the folder's directory. NATA
// writes a folder's collection from what is on disk; on open it compares the catalog with the last collection it
// wrote (kept in its own DB) and, after the user confirms, makes the disk follow what another app changed.
import { isSupportedImage } from "../../media/config/file-formats"
import type { FileHandlePort, FolderPort } from "../../ports/folder.types"
import type { NoticeParams } from "../../ports/notice"
import type { Catalog, CatalogFile } from "../catalog/catalog"
import { inOrder, readCatalog, updateCatalog, type CatalogWrite } from "../catalog/catalog.service"
import { fingerprint, fullHash } from "../catalog/fingerprint"
import { getUniqueFileName, moveFileHandle, writeFileTo } from "../files/file-ops"
import { validateFolderName } from "../folders/folder-name"
import type { MoveMode } from "../project.types"

/** What NATA last wrote for a folder's collection: the base to tell another app's changes from its own. */
export interface CollectionSnapshot {
  name: string
  fileIds: string[]
}

/** A sort folder with its directory. */
export interface FolderRef {
  id: string
  name: string
  dirHandle: FolderPort
}

/** What another app changed in the folder collections, to apply to the disk. */
export interface CollectionPlan {
  /**
   * The collection was renamed; `conflict` says why the directory cannot follow (then it is skipped): `"exists"`
   * for a name in use, otherwise the i18n code of the reason the name is invalid (with its values in `conflictParams`).
   */
  renames: { folderId: string; from: string; to: string; conflict: string | null; conflictParams?: NoticeParams }[]
  /** The collection was deleted: the folder leaves NATA's list, the directory stays. */
  removed: { folderId: string; name: string }[]
  /** Files added to the collection that are not in the directory yet (`path` is where they are now). */
  adds: { folderId: string; fileId: string; path: string }[]
  /** Files taken out of the collection that are still in the directory. */
  removals: { folderId: string; fileId: string; path: string }[]
}

/**
 * Number of changes the plan applies (a rename that cannot be done does not count).
 * @param p The plan.
 * @returns The count.
 */
export const planSize = (p: CollectionPlan): number =>
  p.renames.filter(r => !r.conflict).length + p.removed.length + p.adds.length + p.removals.length

const inFolder = (path: string, folder: string) =>
  path.startsWith(`${folder}/`) && !path.slice(folder.length + 1).includes("/")

// The media files directly in a directory.
const listMedia = async (dir: FolderPort): Promise<{ name: string; file: File }[]> => {
  const out: { name: string; file: File }[] = []
  for await (const entry of dir.values()) {
    if (entry.kind !== "file" || !isSupportedImage(entry.name)) continue
    try {
      out.push({ name: entry.name, file: await entry.getFile() })
    } catch {
      // A file that cannot be read now is left out; the next sync picks it up.
    }
  }
  return out
}

/** Files fingerprinted at the same time (each reads three 64 KB samples). */
const FINGERPRINT_CONCURRENCY = 4

const idByPath = (c: Catalog) => new Map(Object.entries(c.files).map(([id, f]) => [f.path, id]))

/**
 * Writes the collection of each folder from its directory: one entry per media file (a new entry takes the marks
 * of the one other entry with the same fingerprint, its original), the collection named after the folder. Never
 * throws: a catalog that cannot be written must not fail the sort.
 * @param root The project folder.
 * @param folders The sort folders to write.
 * @param opts `removedIds`: collections of deleted folders to remove; `dropPaths`: entries of files NATA deleted.
 * @returns The write result and, when written, what was written per folder.
 */
const syncFolderCollectionsNow = async (
  root: FolderPort,
  folders: readonly FolderRef[],
  opts: { removedIds?: readonly string[]; dropPaths?: readonly string[] } = {}
): Promise<{ result: CatalogWrite | "failed"; snapshots: Record<string, CollectionSnapshot> }> => {
  const snapshots: Record<string, CollectionSnapshot> = {}
  try {
    const listed = await Promise.all(folders.map(async f => ({ folder: f, files: await listMedia(f.dirHandle) })))
    // Fingerprints only for files the catalog has no entry for yet.
    const known = await readCatalog(root)
    const paths = known.catalog ? idByPath(known.catalog) : new Map<string, string>()
    const fresh = new Map<string, Omit<CatalogFile, "path" | "rating" | "colorLabel" | "flag" | "keywords">>()
    const todo = listed.flatMap(({ folder, files }) =>
      files.map(({ name, file }) => ({ path: `${folder.name}/${name}`, file })).filter(x => !paths.has(x.path))
    )
    let next = 0
    const worker = async () => {
      while (next < todo.length) {
        const { path, file } = todo[next++]
        fresh.set(path, { size: file.size, mtime: file.lastModified, fp: await fingerprint(file) })
      }
    }
    await Promise.all(Array.from({ length: Math.min(FINGERPRINT_CONCURRENCY, todo.length) }, worker))
    const removed = new Set(opts.removedIds ?? [])
    const drop = new Set(opts.dropPaths ?? [])
    const result = await updateCatalog(root, c => {
      const dropped = new Set(Object.keys(c.files).filter(id => drop.has(c.files[id].path)))
      for (const id of dropped) delete c.files[id]
      const byPath = idByPath(c)
      c.collections = c.collections
        .filter(k => !removed.has(k.id))
        .map(k =>
          k.fileIds.some(f => dropped.has(f)) ? { ...k, fileIds: k.fileIds.filter(f => !dropped.has(f)) } : k
        )
      for (const { folder, files } of listed) {
        const fileIds: string[] = []
        for (const { name } of files) {
          const path = `${folder.name}/${name}`
          let id = byPath.get(path)
          const info = fresh.get(path)
          if (!id && info) {
            const twins = Object.values(c.files).filter(f => f.fp === info.fp)
            const from = twins.length === 1 ? twins[0] : null
            id = crypto.randomUUID()
            c.files[id] = {
              path,
              ...info,
              rating: from?.rating ?? 0,
              colorLabel: from?.colorLabel ?? null,
              flag: from?.flag ?? null,
              keywords: [...(from?.keywords ?? [])],
              ...(from?.source ? { source: { ...from.source } } : {})
            }
            byPath.set(path, id)
          }
          if (id) fileIds.push(id)
        }
        const existing = c.collections.find(k => k.id === folder.id)
        const same =
          existing &&
          existing.name === folder.name &&
          JSON.stringify([...existing.fileIds].sort()) === JSON.stringify([...fileIds].sort())
        if (!existing)
          c.collections.push({ id: folder.id, name: folder.name, fileIds, createdAt: new Date().toISOString() })
        else if (!same) Object.assign(existing, { name: folder.name, fileIds })
        snapshots[folder.id] = { name: folder.name, fileIds: existing && same ? existing.fileIds : fileIds }
      }
      return c
    })
    return { result, snapshots: result === "written" ? snapshots : {} }
  } catch (err) {
    console.warn("[Catalog] could not write the folder collections:", err)
    return { result: "failed", snapshots: {} }
  }
}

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

/** What applying a plan changed, for the caller's state. */
export interface ApplyResult {
  failed: number
  /** Folders whose directory now has a new name. */
  renamed: Record<string, { name: string; dirHandle: FolderPort }>
  removedFolderIds: string[]
  /** Root photos now sorted into a folder (photo key → folder id). */
  sorted: Record<string, string>
  /** Root photos no longer sorted into the given folder. */
  unsorted: { key: string; folderId: string }[]
}

const fileAt = async (root: FolderPort, path: string) => {
  const parts = path.split("/")
  let dir = root
  for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part)
  const name = parts[parts.length - 1]
  return { dir, name, handle: await dir.getFileHandle(name) }
}

const exists = async (root: FolderPort, name: string) => {
  try {
    await root.getDirectoryHandle(name)
    return true
  } catch {
    return false
  }
}

// Moves everything in `src` (subdirectories too) into `dest`, removing each emptied subdirectory from `src`.
const moveTree = async (src: FolderPort, dest: FolderPort): Promise<void> => {
  const entries: (FileHandlePort | FolderPort)[] = []
  for await (const entry of src.values()) entries.push(entry)
  for (const entry of entries) {
    if (entry.kind === "file") {
      await moveFileHandle(entry, dest, entry.name, src, entry.name)
    } else {
      const sub = await dest.getDirectoryHandle(entry.name, { create: true })
      await moveTree(entry, sub)
      await src.removeEntry(entry.name)
    }
  }
}

/**
 * Renames a sort folder's directory: the native move when the browser has it, else a new directory, everything
 * in it (subfolders too) moved into it, and the old one removed once empty.
 * @param root The project folder.
 * @param dir The folder's directory.
 * @param to The new name.
 * @returns The directory under its new name.
 */
const renameDir = async (root: FolderPort, dir: FolderPort, to: string): Promise<FolderPort> => {
  if (dir.move) {
    try {
      await dir.move(to)
      return await root.getDirectoryHandle(to)
    } catch {
      // Not supported for this directory: move the files one by one.
    }
  }
  const dest = await root.getDirectoryHandle(to, { create: true })
  await moveTree(dir, dest)
  await root.removeEntry(dir.name)
  return dest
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

/**
 * syncFolderCollections, queued behind the catalog actions started before it (see `inOrder`).
 * @returns What `syncFolderCollectionsNow` returns.
 */
export const syncFolderCollections: typeof syncFolderCollectionsNow = (...args) =>
  inOrder(() => syncFolderCollectionsNow(...args))
