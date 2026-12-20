// Reads the marks (rating, color label, flag) of files in the shared catalog. Writing them is in the marks store.
import type { FolderPort } from "../../../ports/index.ts"
import { marksOf } from "../helpers/index.ts"
import type { Marks } from "../types/index.ts"
import { readCatalog } from "./catalog.service.ts"

/**
 * Reads the marks of every file in the catalog, by path relative to the project folder.
 * @param root The project folder.
 * @returns The marks by path; empty without a catalog.
 */
export const loadMarks = async (root: FolderPort): Promise<Map<string, Marks>> => {
  const read = await readCatalog(root)
  return read.catalog ? marksOf(read.catalog) : new Map()
}
