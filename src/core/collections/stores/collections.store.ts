// Each sort folder is a collection in the shared catalog (design-system/foundations/Katalog.mdx, "Koleksi folder
// NATA"): the collection's id is the folder's id and its members are the files in the folder's directory. NATA
// writes a folder's collection from what is on disk. It writes through the catalog queues, so it sits with the stores.
import {
  fingerprint,
  inOrder,
  readCatalog,
  updateCatalog,
  type Catalog,
  type CatalogWrite
} from "../../catalog/index.ts"
import type { FolderPort } from "../../ports/index.ts"
import { FINGERPRINT_CONCURRENCY } from "../constants/index.ts"
import { idByPath } from "../helpers/index.ts"
import { listMedia } from "../services/index.ts"
import type { CollectionSnapshot, FolderRef, FreshInfo, SyncOptions } from "../types/index.ts"

/**
 * Takes the dropped entries out of the catalog and out of the collections, and the collections of deleted folders.
 * @param c The catalog (changed in place).
 * @param drop Paths of files NATA deleted.
 * @param removed Ids of the deleted folders.
 * @returns The ids of the dropped entries.
 */
const dropEntries = (c: Catalog, drop: ReadonlySet<string>, removed: ReadonlySet<string>): Set<string> => {
  const dropped = new Set(Object.keys(c.files).filter(id => drop.has(c.files[id].path)))
  for (const id of dropped) delete c.files[id]
  c.collections = c.collections
    .filter(k => !removed.has(k.id))
    .map(k =>
      k.fileIds.some(f => dropped.has(f)) ? { ...k, fileIds: k.fileIds.filter(f => !dropped.has(f)) } : k
    )
  return dropped
}

/**
 * Adds an entry for a file new to the catalog; it takes the marks of the one other entry with the same fingerprint.
 * @param c The catalog (changed in place).
 * @param path The file's path.
 * @param info Its size, time and fingerprint.
 * @returns The new entry's id.
 */
const addEntry = (c: Catalog, path: string, info: FreshInfo): string => {
  const twins = Object.values(c.files).filter(f => f.fp === info.fp)
  const from = twins.length === 1 ? twins[0] : null
  const id = crypto.randomUUID()
  c.files[id] = {
    path,
    ...info,
    rating: from?.rating ?? 0,
    colorLabel: from?.colorLabel ?? null,
    flag: from?.flag ?? null,
    keywords: [...(from?.keywords ?? [])],
    ...(from?.source ? { source: { ...from.source } } : {})
  }
  return id
}

/**
 * Writes one folder's collection from its files and returns what was written.
 * @param c The catalog (changed in place).
 * @param folder The sort folder.
 * @param fileIds The ids of the files in its directory.
 * @returns The snapshot of the collection.
 */
const writeCollection = (c: Catalog, folder: FolderRef, fileIds: string[]): CollectionSnapshot => {
  const existing = c.collections.find(k => k.id === folder.id)
  const same =
    existing?.name === folder.name &&
    JSON.stringify([...existing.fileIds].sort()) === JSON.stringify([...fileIds].sort())
  if (!existing)
    c.collections.push({ id: folder.id, name: folder.name, fileIds, createdAt: new Date().toISOString() })
  else if (!same) Object.assign(existing, { name: folder.name, fileIds })
  return { name: folder.name, fileIds: existing && same ? existing.fileIds : fileIds }
}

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
  opts: SyncOptions = {}
): Promise<{ result: CatalogWrite | "failed"; snapshots: Record<string, CollectionSnapshot> }> => {
  const snapshots: Record<string, CollectionSnapshot> = {}
  try {
    const listed = await Promise.all(folders.map(async f => ({ folder: f, files: await listMedia(f.dirHandle) })))
    // Fingerprints only for files the catalog has no entry for yet.
    const known = await readCatalog(root)
    const paths = known.catalog ? idByPath(known.catalog) : new Map<string, string>()
    const fresh = new Map<string, FreshInfo>()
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
      dropEntries(c, drop, removed)
      const byPath = idByPath(c)
      for (const { folder, files } of listed) {
        const fileIds: string[] = []
        for (const { name } of files) {
          const path = `${folder.name}/${name}`
          let id = byPath.get(path)
          const info = fresh.get(path)
          if (!id && info) {
            id = addEntry(c, path, info)
            byPath.set(path, id)
          }
          if (id) fileIds.push(id)
        }
        snapshots[folder.id] = writeCollection(c, folder, fileIds)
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
 * syncFolderCollections, queued behind the catalog actions started before it (see `inOrder`).
 * @returns What `syncFolderCollectionsNow` returns.
 */
export const syncFolderCollections: typeof syncFolderCollectionsNow = (...args) =>
  inOrder(() => syncFolderCollectionsNow(...args))
