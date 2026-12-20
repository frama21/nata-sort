import type { Catalog } from "../types/index.ts"

/**
 * The entry of a file NATA moved: found by its old path, else by a unique fingerprint.
 * @param c The catalog.
 * @param from The path before the move.
 * @param fp The file's fingerprint.
 * @returns The entry id, or undefined when there is none (or the fingerprint is not unique).
 */
export const entryFor = (c: Catalog, from: string, fp: string): string | undefined => {
  const byPath = Object.keys(c.files).find(id => c.files[id].path === from)
  if (byPath) return byPath
  const byFp = Object.keys(c.files).filter(id => c.files[id].fp === fp)
  return byFp.length === 1 ? byFp[0] : undefined
}
