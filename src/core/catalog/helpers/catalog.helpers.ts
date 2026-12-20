// The shared catalog `.creative-suite.json` v2 (design-system/foundations/Katalog.mdx): validation and
// three-way merge, pure functions with no file access. The contract is the design system's fixtures
// (design-system/lib/catalog-fixtures/cases.json); the unit test runs every one of them.
import { isHexColor } from "../../project/index.ts"
import { CATALOG_SCHEMA_VERSION, PRESET_LABELS, SHARED_FIELDS, WRITERS } from "../constants/index.ts"
import type { Catalog, CatalogFile, CatalogStatus, LabelColor } from "../types/index.ts"

/**
 * Whether a value may be a catalog label: a preset, or a canonical lowercase `#rrggbb`.
 * @param v Any value.
 * @returns True for a valid `LabelColor`.
 */
export const isLabelColor = (v: unknown): v is LabelColor =>
  (typeof v === "string" && PRESET_LABELS.includes(v)) || isHexColor(v)

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v)
const isInt = (v: unknown, min = 0): v is number => Number.isInteger(v) && (v as number) >= min
const isStr = (v: unknown): v is string => typeof v === "string"

const sourceOk = (s: unknown): boolean =>
  isObj(s) && isStr(s.path) && isStr(s.fp) && s.fp.length > 0 && isStr(s.app) && s.app.length > 0

const fileOk = (f: unknown): boolean =>
  isObj(f) &&
  isStr(f.path) &&
  isInt(f.size) &&
  typeof f.mtime === "number" &&
  f.mtime >= 0 &&
  isStr(f.fp) &&
  f.fp.length > 0 &&
  isInt(f.rating) &&
  f.rating <= 5 &&
  (f.colorLabel === null || isLabelColor(f.colorLabel)) &&
  (f.flag === null || f.flag === "pick" || f.flag === "reject") &&
  Array.isArray(f.keywords) &&
  f.keywords.every(isStr) &&
  (f.missing === undefined || typeof f.missing === "boolean") &&
  (f.source === undefined || sourceOk(f.source))

const collectionOk = (k: unknown): boolean =>
  isObj(k) &&
  isStr(k.id) &&
  isStr(k.name) &&
  isStr(k.createdAt) &&
  Array.isArray(k.fileIds) &&
  k.fileIds.every(isStr)

/**
 * The status of a catalog from its file text. Unknown keys at the top level and in `ext` do not make it invalid.
 * @param text The content of `.creative-suite.json`.
 * @returns `valid`, `readonly` (newer schema) or `corrupt`.
 */
export function catalogStatus(text: string): CatalogStatus {
  let c: unknown
  try {
    c = JSON.parse(text)
  } catch {
    return "corrupt"
  }
  if (!isObj(c) || c.app !== "creative-suite" || !isInt(c.schemaVersion, 1)) return "corrupt"
  if (c.schemaVersion > CATALOG_SCHEMA_VERSION) return "readonly"
  const w = c.writer
  const ok =
    isInt(c.revision) &&
    isStr(c.updatedAt) &&
    isObj(w) &&
    isStr(w.app) &&
    WRITERS.includes(w.app) &&
    isStr(w.version) &&
    isObj(c.files) &&
    Object.values(c.files).every(fileOk) &&
    Array.isArray(c.collections) &&
    c.collections.every(collectionOk) &&
    isObj(c.ext)
  return ok ? "valid" : "corrupt"
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Merges one file present on both sides: the fields I changed against base win, the rest comes from disk.
 * @param b The file as I read it.
 * @param m The file with my changes.
 * @param d The file on disk now.
 * @returns The merged file.
 */
const mergeFileFields = (b: CatalogFile, m: CatalogFile, d: CatalogFile): CatalogFile => {
  const out: Record<string, unknown> = { ...d }
  for (const k of SHARED_FIELDS) {
    if (same(m[k], b[k])) continue
    if (m[k] === undefined) delete out[k]
    else out[k] = m[k]
  }
  return out as unknown as CatalogFile
}

/**
 * Three-way merge of the file entries (see `mergeCatalog`).
 * @param base The catalog as I read it.
 * @param mine The catalog with my changes.
 * @param disk The catalog on disk now.
 * @returns The merged files by id.
 */
const mergeFiles = (base: Catalog, mine: Catalog, disk: Catalog): Catalog["files"] => {
  const files: Catalog["files"] = { ...disk.files }
  for (const id of new Set([...Object.keys(base.files), ...Object.keys(mine.files)])) {
    const b = base.files[id]
    const m = mine.files[id]
    const d = disk.files[id]
    if (!m) {
      if (b && d && same(b, d)) delete files[id]
    } else files[id] = b && d ? mergeFileFields(b, m, d) : m
  }
  return files
}

/**
 * Three-way merge of the collections (see `mergeCatalog`).
 * @param base The catalog as I read it.
 * @param mine The catalog with my changes.
 * @param disk The catalog on disk now.
 * @returns The merged collections.
 */
const mergeCollections = (base: Catalog, mine: Catalog, disk: Catalog): Catalog["collections"] => {
  const cols = new Map(disk.collections.map(k => [k.id, k]))
  const baseCols = new Map(base.collections.map(k => [k.id, k]))
  for (const k of mine.collections) if (!same(k, baseCols.get(k.id))) cols.set(k.id, k)
  for (const k of base.collections) {
    if (!mine.collections.some(x => x.id === k.id) && same(k, cols.get(k.id))) cols.delete(k.id)
  }
  return [...cols.values()]
}

/**
 * Three-way merge before a write: what I changed (mine against base, the catalog I read) wins per field;
 * fields I did not change come from disk. A file or collection I removed stays removed if disk did not change it.
 * The result has `schemaVersion` 2 (a v1 catalog rewritten becomes v2), `revision = disk.revision + 1`, and `ext` from disk overwritten by my keys.
 * ponytail: merges per field, not per keyword; two apps adding different keywords to one file, the last wins.
 * @param base The catalog as I read it.
 * @param mine The catalog with my changes.
 * @param disk The catalog on disk now.
 * @returns The catalog to write.
 */
export function mergeCatalog(base: Catalog, mine: Catalog, disk: Catalog): Catalog {
  return {
    ...disk,
    schemaVersion: CATALOG_SCHEMA_VERSION,
    revision: disk.revision + 1,
    updatedAt: mine.updatedAt,
    writer: mine.writer,
    files: mergeFiles(base, mine, disk),
    collections: mergeCollections(base, mine, disk),
    ext: { ...disk.ext, ...mine.ext }
  }
}
