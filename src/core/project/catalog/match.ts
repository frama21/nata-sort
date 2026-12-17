import type { CatalogFile } from "./catalog"

// Matching catalog entries to the files found when a folder is opened (design-system/foundations/Katalog.mdx,
// "Mencocokkan file saat folder dibuka"). Pure: the caller checks which paths exist and reads the candidates.

/** A file found on disk that an entry may have moved to. */
export interface MatchCandidate {
  path: string
  size: number
  fp: string
}

export interface MatchResult {
  /** Entries whose path still exists (a `missing` mark is cleared). */
  found: string[]
  /** Entries whose file moved to exactly one candidate: the new path. */
  moved: Record<string, string>
  /** Entries with no candidate: marked `missing`, metadata kept. */
  missing: string[]
  /** Entries with several candidates: kept, not guessed; the user is asked. */
  ambiguous: Record<string, string[]>
}

/**
 * The entries whose path is gone, and the sizes worth fingerprinting (a candidate of another size cannot match).
 * @param files The catalog entries by id.
 * @param existing The ids whose path still exists.
 * @returns The ids to look up and their sizes.
 */
export const unresolved = (files: Record<string, CatalogFile>, existing: ReadonlySet<string>) => {
  const ids = Object.keys(files).filter(id => !existing.has(id))
  return { ids, sizes: new Set(ids.map(id => files[id].size)) }
}

/**
 * Decides what happened to every entry: kept, moved to one file, missing, or ambiguous.
 * A candidate that is already another entry's path, or that two lost entries both match, is never taken silently.
 * @param files The catalog entries by id.
 * @param existing The ids whose path still exists.
 * @param candidates The files found, with their fingerprint (only those whose size matches a lost entry are needed).
 * @returns What to change.
 */
export const matchCatalog = (
  files: Record<string, CatalogFile>,
  existing: ReadonlySet<string>,
  candidates: readonly MatchCandidate[]
): MatchResult => {
  const taken = new Set([...existing].map(id => files[id].path))
  const free = candidates.filter(c => !taken.has(c.path))
  const result: MatchResult = { found: [...existing], moved: {}, missing: [], ambiguous: {} }
  const claims = new Map<string, string[]>()
  const matches = new Map<string, string[]>()
  for (const id of unresolved(files, existing).ids) {
    const paths = free.filter(c => c.fp === files[id].fp).map(c => c.path)
    matches.set(id, paths)
    for (const p of paths) claims.set(p, [...(claims.get(p) ?? []), id])
  }
  for (const [id, paths] of matches) {
    if (paths.length === 0) result.missing.push(id)
    else if (paths.length === 1 && claims.get(paths[0])!.length === 1) result.moved[id] = paths[0]
    else result.ambiguous[id] = paths
  }
  return result
}
