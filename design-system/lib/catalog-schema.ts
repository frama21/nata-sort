// Skema katalog bersama `.creative-suite.json` v2 (E2-1). Hanya tipe dan konstanta: app memvalidasi dengan zod sendiri.
// Sumber keputusan: halaman Notion "Spesifikasi konvensi folder project" (E0-4), dirapikan di sini sebagai kontrak.
import type { LabelColor } from "./apps.ts"

export type Rating = 0 | 1 | 2 | 3 | 4 | 5
/** Penanda pilihan: dipilih (pick), ditolak (reject), atau tanpa penanda. */
export type Flag = "pick" | "reject" | null
export const CATALOG_SCHEMA_VERSION = 2

/** Data bersama satu file media. Data khusus app (edit, timeline, operasi) TIDAK masuk sini. */
export interface CatalogFile {
  /** Path relatif ke root project; hanya petunjuk, identitas sebenarnya `fp`. */
  path: string
  size: number
  /** Waktu ubah file, milidetik epoch. */
  mtime: number
  /** Fingerprint: ukuran + hash tiga sampel 64 KB (awal, tengah, akhir); hash penuh hanya untuk kasus ambigu. */
  fp: string
  rating: Rating
  /** null, nama preset, atau hex kanonik `#rrggbb` huruf kecil (v2; v1 hanya preset). */
  colorLabel: LabelColor | null
  flag: Flag
  keywords: string[]
  /** Tidak ditemukan saat folder dibuka; metadata dipertahankan, jangan dihapus. */
  missing?: boolean
  /** Asal file hasil ekspor (E3-5): path dan `fp` file sumber saat ekspor, dan app yang mengekspor. */
  source?: CatalogSource
}

/** Tautan ke file sumber. Tetap disimpan walau sumbernya hilang atau dipindah. */
export interface CatalogSource {
  path: string
  fp: string
  /** Id app penulis, sama dengan `writer.app` (mis. `rona-photo`). */
  app: string
}

export interface CatalogCollection {
  id: string
  name: string
  fileIds: string[]
  createdAt: string
}

export interface Catalog {
  app: "creative-suite"
  schemaVersion: typeof CATALOG_SCHEMA_VERSION
  /** Naik 1 tiap tulis; dipakai deteksi konflik (baca ulang, bandingkan, gabung, tulis revision+1). */
  revision: number
  updatedAt: string
  writer: { app: "nata-sort" | "rona-photo" | "kala-video"; version: string }
  /** Kunci: `fileId` (UUID; RONA memakai ulang UUID gambarnya). */
  files: Record<string, CatalogFile>
  collections: CatalogCollection[]
  /** Kunci tak dikenal dipertahankan saat tulis ulang. */
  ext: Record<string, unknown>
}

/** Peran tiap app terhadap katalog. KALA hanya membaca sampai E2-6 memutuskan lain. */
export const CATALOG_ROLES = {
  "nata-sort": { read: true, write: true },
  "rona-photo": { read: true, write: true },
  "kala-video": { read: true, write: false }
} as const
