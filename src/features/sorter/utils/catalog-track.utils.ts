// Keeps the shared catalog's paths true when files move (design-system/foundations/Katalog.mdx): a cut or its
// undo moves the entry's path along with the file, and opening a folder finds files that moved outside NATA
// by their fingerprint. The catalog is lazy: an entry is created the first time NATA moves a file.
import {
  fingerprint,
  matchCatalog,
  unresolved,
  type Catalog,
  type CatalogFile,
  type CatalogStatus,
  type MatchCandidate
} from "@/shared/lib/catalog"
import { inOrder, readCatalog, updateCatalog, type CatalogWrite } from "../services/catalog.service"

/** One file that moved: its path relative to the project folder before and after, and the file (at its new place). */
export interface MoveRecord {
  from: string
  to: string
  file: File
}

/** A file on disk that an entry with several candidates may have moved to. */
interface CatalogCandidate {
  path: string
  size: number
  modified: number
}

/** An entry whose file has more than one candidate: the user is asked which one it is. */
export interface Ambiguity {
  id: string
  path: string
  candidates: CatalogCandidate[]
}

export interface ReconcileResult {
  status: "none" | CatalogStatus
  ambiguous: Ambiguity[]
}

const resolveFile = async (root: FileSystemDirectoryHandle, path: string): Promise<File | null> => {
  try {
    const parts = path.split("/")
    let dir = root
    for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part)
    return await (await dir.getFileHandle(parts[parts.length - 1])).getFile()
  } catch {
    return null
  }
}

const listFiles = async (dir: FileSystemDirectoryHandle, prefix: string, out: { path: string; file: File }[]) => {
  for await (const entry of dir.values()) {
    if (entry.kind !== "file") continue
    try {
      out.push({ path: prefix + entry.name, file: await entry.getFile() })
    } catch {
      // A file that vanished or is locked cannot be a candidate.
    }
  }
}

/**
 * Compares the catalog with the folder that was just opened. A path that still exists stays; a lost path is looked
 * up by fingerprint in the project folder and the first level of the sort folders (only files of the same size are
 * read). One match updates the path, none marks the entry `missing` (metadata kept), several are returned to ask.
 * @param root The project folder.
 * @param sortDirs The sort folders (first level).
 * @returns The catalog status and the entries to ask about.
 */
export const reconcileOnOpen = async (
  root: FileSystemDirectoryHandle,
  sortDirs: readonly FileSystemDirectoryHandle[]
): Promise<ReconcileResult> => {
  const read = await readCatalog(root)
  if (!read.catalog || read.status !== "valid") return { status: read.status, ambiguous: [] }
  const files = read.catalog.files

  const existing = new Set<string>()
  for (const [id, f] of Object.entries(files)) if (await resolveFile(root, f.path)) existing.add(id)
  const lost = unresolved(files, existing)

  const pool: { path: string; file: File }[] = []
  if (lost.ids.length > 0) {
    await listFiles(root, "", pool)
    for (const dir of sortDirs) await listFiles(dir, `${dir.name}/`, pool)
  }
  const sameSize = pool.filter(p => lost.sizes.has(p.file.size))
  const candidates: MatchCandidate[] = await Promise.all(
    sameSize.map(async p => ({ path: p.path, size: p.file.size, fp: await fingerprint(p.file) }))
  )
  const info = new Map(sameSize.map(p => [p.path, p.file]))
  const result = matchCatalog(files, existing, candidates)

  const clear = result.found.filter(id => files[id].missing)
  const flag = result.missing.filter(id => !files[id].missing)
  const moved = Object.keys(result.moved)
  if (clear.length + flag.length + moved.length > 0) {
    await updateCatalog(root, c => {
      for (const id of clear) delete c.files[id].missing
      for (const id of flag) c.files[id].missing = true
      for (const [id, path] of Object.entries(result.moved)) {
        c.files[id].path = path
        delete c.files[id].missing
      }
      return c
    })
  }

  const ambiguous = Object.entries(result.ambiguous).map(([id, paths]) => ({
    id,
    path: files[id].path,
    candidates: paths.map(p => ({ path: p, size: info.get(p)!.size, modified: info.get(p)!.lastModified }))
  }))
  return { status: "valid", ambiguous }
}

/**
 * Answers an ambiguity: the entry's file is the chosen candidate, or none of them (it becomes `missing`).
 * @param root The project folder.
 * @param id The catalog entry.
 * @param path The chosen candidate's path, or null for "none of these".
 * @returns The write result.
 */
export const resolveAmbiguity = (
  root: FileSystemDirectoryHandle,
  id: string,
  path: string | null
): Promise<CatalogWrite> =>
  updateCatalog(root, c => {
    const entry = c.files[id]
    if (!entry) return c
    if (path) {
      entry.path = path
      delete entry.missing
    } else {
      entry.missing = true
    }
    return c
  })

const entryFor = (c: Catalog, from: string, fp: string): string | undefined => {
  const byPath = Object.keys(c.files).find(id => c.files[id].path === from)
  if (byPath) return byPath
  const byFp = Object.keys(c.files).filter(id => c.files[id].fp === fp)
  return byFp.length === 1 ? byFp[0] : undefined
}

/**
 * Makes the catalog follow files that NATA moved (a cut, or its undo): the entry found by its old path (else by
 * a unique fingerprint) gets the new path; a file with no entry gets one. Never throws: a catalog that cannot be
 * written must not fail the sort.
 * @param root The project folder.
 * @param moves The moved files.
 * @returns The write result, or `failed` when it could not be done.
 */
const trackMovesNow = async (
  root: FileSystemDirectoryHandle,
  moves: readonly MoveRecord[]
): Promise<CatalogWrite | "failed"> => {
  if (moves.length === 0) return "written"
  try {
    const fps = await Promise.all(moves.map(m => fingerprint(m.file)))
    return await updateCatalog(root, c => {
      moves.forEach((m, i) => {
        const id = entryFor(c, m.from, fps[i])
        if (id) {
          c.files[id].path = m.to
          delete c.files[id].missing
          return
        }
        const entry: CatalogFile = {
          path: m.to,
          size: m.file.size,
          mtime: m.file.lastModified,
          fp: fps[i],
          rating: 0,
          colorLabel: null,
          flag: null,
          keywords: []
        }
        c.files[crypto.randomUUID()] = entry
      })
      return c
    })
  } catch (err) {
    console.warn("[Catalog] could not update the catalog:", err)
    return "failed"
  }
}

/**
 * trackMoves, queued behind the catalog actions started before it (see `inOrder`).
 * @returns What `trackMovesNow` returns.
 */
export const trackMoves: typeof trackMovesNow = (...args) => inOrder(() => trackMovesNow(...args))
