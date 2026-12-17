// Reads and writes the marks (rating, color label, flag) of files in the shared catalog. An entry is created the
// first time a file gets data.
// Runtime imports spell `.ts` so the MCP server can run this file as it is (`node mcp/server.ts`).
import type { FolderPort } from "../../ports/folder.types"
import type { Catalog, CatalogFile } from "./catalog"
import { inOrder, readCatalog, updateCatalog, type CatalogWrite } from "./catalog.service.ts"
import { fingerprint } from "./fingerprint.ts"
import { marksOf, type Marks } from "./marks.ts"

/**
 * Reads the marks of every file in the catalog, by path relative to the project folder.
 * @param root The project folder.
 * @returns The marks by path; empty without a catalog.
 */
export const loadMarks = async (root: FolderPort): Promise<Map<string, Marks>> => {
  const read = await readCatalog(root)
  return read.catalog ? marksOf(read.catalog) : new Map()
}

// By path only: two files with the same content (a copy in a sort folder) must keep separate marks.
const findEntry = (c: Catalog, path: string): string | undefined =>
  Object.keys(c.files).find(id => c.files[id].path === path)

/**
 * Writes marks for files: an entry is found by its path or created, so the fingerprint is
 * only needed for a file that has no entry yet. Never throws: a catalog that cannot be written must not fail
 * anything else.
 * @param root The project folder.
 * @param files The files and the marks each should have afterwards.
 * @returns The write result, or `failed`.
 */
const writeMarksNow = async (
  root: FolderPort,
  files: readonly { path: string; file: File; marks: Marks }[]
): Promise<CatalogWrite | "failed"> => {
  try {
    const fps = await Promise.all(files.map(f => fingerprint(f.file).catch(() => null)))
    return await updateCatalog(root, c => {
      files.forEach((f, i) => {
        const id = findEntry(c, f.path)
        if (id) {
          Object.assign(c.files[id], f.marks)
          return
        }
        if (!fps[i]) return // a file that cannot be read cannot get an entry
        const entry: CatalogFile = {
          path: f.path,
          size: f.file.size,
          mtime: f.file.lastModified,
          fp: fps[i],
          ...f.marks,
          keywords: []
        }
        c.files[crypto.randomUUID()] = entry
      })
      return c
    })
  } catch (err) {
    console.warn("[Catalog] could not write the marks:", err)
    return "failed"
  }
}

/**
 * writeMarks, queued behind the catalog actions started before it (see `inOrder`).
 * @returns What `writeMarksNow` returns.
 */
export const writeMarks: typeof writeMarksNow = (...args) => inOrder(() => writeMarksNow(...args))
