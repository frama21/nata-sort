// Implementasi acuan katalog `.creative-suite.json` v2 (E2-1, E2-2): validasi dan penggabungan tiga arah.
// TypeScript murni tanpa dependensi. App boleh menyalin atau menulis ulang (zod di KALA, kode biasa di RONA/NATA);
// kontraknya adalah fixture di `catalog-fixtures/` (cases.json): setiap app wajib memberi hasil yang sama.
import { LABEL_COLORS } from "./apps.ts"
import { isHexColor } from "./color.ts"
import { CATALOG_SCHEMA_VERSION, type Catalog, type CatalogFile } from "./catalog-schema.ts"

/** `valid` boleh dibaca dan ditulis; `readonly` versi skema lebih baru: baca saja, jangan tulis; `corrupt` jangan timpa, pulihkan dari .bak atau karantina. */
export type CatalogStatus = "valid" | "readonly" | "corrupt"

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)
const isInt = (v: unknown, min = 0) => Number.isInteger(v) && (v as number) >= min
const isStr = (v: unknown) => typeof v === "string"
const WRITERS = ["nata-sort", "rona-photo", "kala-video"]

function fileOk(f: unknown): boolean {
  if (!isObj(f)) return false
  return isStr(f.path) && isInt(f.size) && typeof f.mtime === "number" && f.mtime >= 0
    && isStr(f.fp) && (f.fp as string).length > 0
    && isInt(f.rating) && (f.rating as number) <= 5
    && (f.colorLabel === null || LABEL_COLORS.includes(f.colorLabel as never) || isHexColor(f.colorLabel))
    && (f.flag === null || f.flag === "pick" || f.flag === "reject")
    && Array.isArray(f.keywords) && f.keywords.every(isStr)
    && (f.missing === undefined || typeof f.missing === "boolean")
    && (f.source === undefined || (isObj(f.source) && isStr(f.source.path) && isStr(f.source.fp)
      && (f.source.fp as string).length > 0 && isStr(f.source.app) && (f.source.app as string).length > 0))
}

/**
 * Status katalog dari teks file. Kunci tak dikenal di tingkat atas dan di `ext` tidak membuat file tidak valid.
 * @param text - Isi `.creative-suite.json`.
 */
export function catalogStatus(text: string): CatalogStatus {
  let c: unknown
  try { c = JSON.parse(text) } catch { return "corrupt" }
  if (!isObj(c) || c.app !== "creative-suite" || !isInt(c.schemaVersion, 1)) return "corrupt"
  if ((c.schemaVersion as number) > CATALOG_SCHEMA_VERSION) return "readonly"
  const w = c.writer
  const ok = isInt(c.revision) && isStr(c.updatedAt)
    && isObj(w) && WRITERS.includes(w.app as string) && isStr(w.version)
    && isObj(c.files) && Object.values(c.files).every(fileOk)
    && Array.isArray(c.collections) && c.collections.every((k) => isObj(k) && isStr(k.id) && isStr(k.name) && isStr(k.createdAt) && Array.isArray(k.fileIds) && k.fileIds.every(isStr))
    && isObj(c.ext)
  return ok ? "valid" : "corrupt"
}

const SHARED: (keyof CatalogFile)[] = ["path", "size", "mtime", "fp", "rating", "colorLabel", "flag", "keywords", "missing", "source"]
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Gabung tiga arah sebelum menulis: perubahan saya (mine terhadap base, yang saya baca) menang per field;
 * field yang tidak saya ubah diambil dari disk. File yang saya hapus tetap terhapus bila disk tidak mengubahnya.
 * Koleksi digabung per `id` dengan aturan yang sama. Hasil: revision = disk.revision + 1, schemaVersion = versi ini (katalog v1 yang ditulis ulang menjadi v2), `ext` dari disk ditimpa kunci milik saya.
 * ponytail: merge per field, bukan per butir keywords; dua app yang menambah keyword berbeda pada file sama, yang terakhir menang.
 */
export function mergeCatalog(base: Catalog, mine: Catalog, disk: Catalog): Catalog {
  const files: Catalog["files"] = { ...disk.files }
  for (const id of new Set([...Object.keys(base.files), ...Object.keys(mine.files)])) {
    const b = base.files[id], m = mine.files[id], d = disk.files[id]
    if (!m) { if (b && d && same(b, d)) delete files[id]; continue }
    if (!b || !d) { files[id] = m; continue }
    const out = { ...d } as Record<string, unknown>
    for (const k of SHARED) if (!same(m[k], b[k])) { if (m[k] === undefined) delete out[k]; else out[k] = m[k] }
    files[id] = out as unknown as CatalogFile
  }
  const cols = new Map(disk.collections.map((k) => [k.id, k]))
  const baseCols = new Map(base.collections.map((k) => [k.id, k]))
  for (const k of mine.collections) if (!same(k, baseCols.get(k.id))) cols.set(k.id, k)
  for (const k of base.collections) if (!mine.collections.some((x) => x.id === k.id) && same(k, cols.get(k.id))) cols.delete(k.id)
  return { ...disk, schemaVersion: CATALOG_SCHEMA_VERSION, revision: disk.revision + 1, updatedAt: mine.updatedAt, writer: mine.writer, files, collections: [...cols.values()], ext: { ...disk.ext, ...mine.ext } }
}

/** Panjang satu sampel fingerprint: 64 KB. */
export const FP_SAMPLE = 65536

/** Offset tiga sampel (awal, tengah, akhir); file < 192 KB menghasilkan sampel yang saling tumpang tindih. */
export function fingerprintOffsets(size: number): [number, number, number] {
  const last = Math.max(0, size - FP_SAMPLE)
  return [0, Math.floor(last / 2), last]
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("")

/**
 * Fingerprint file: `${size}:${h(awal)}:${h(tengah)}:${h(akhir)}`, h = 8 hex pertama SHA-256 sampel 64 KB (WebCrypto).
 * Sama persis di tiga app; dicek oleh fixture `fingerprint-cases.json`.
 */
export async function fingerprint(blob: Blob): Promise<string> {
  const parts = await Promise.all(fingerprintOffsets(blob.size).map(async (o) => {
    const bytes = await blob.slice(o, Math.min(o + FP_SAMPLE, blob.size)).arrayBuffer()
    return hex(await crypto.subtle.digest("SHA-256", bytes)).slice(0, 8)
  }))
  return `${blob.size}:${parts.join(":")}`
}

/** Hash penuh (SHA-256 hex seluruh isi), hanya untuk memecah kandidat yang `fp`-nya sama. */
export async function fullHash(blob: Blob): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()))
}
