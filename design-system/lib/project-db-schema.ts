// Kontrak baca-saja DB tiap app (E3-1): NATA, RONA, KALA saling membaca DB yang lain tanpa menulis.
// Hanya tipe dan konstanta; tiap app mengimplementasikan sendiri dan menjalankan fixture yang sama (lihat project-db-reference.ts).
import type { LabelColor } from "./apps.ts"

export type DbApp = "nata" | "rona" | "kala"

/** Nama file DB per app, urutan baca: yang pertama dicoba dulu, sisanya nama lama (NATA saja). */
export const PROJECT_DB_FILES: Record<DbApp, string[]> = {
  nata: [".nata-sort-db.json", "nata-sort-db.json", "nata-photo-db.json", "photo-sorter-db.json"],
  rona: [".rona-db.json"], // mode directory; mode OPFS tidak ada di folder, jadi tidak terbaca app lain
  kala: [".kala-video-db.json"]
}

/** Versi tertinggi yang dikenal tiap app. Lebih baru dari ini = `readonly`. */
export const KNOWN_DB_VERSION = { nata: 2, rona: 2, kala: 5 } as const

/** valid = terbaca; readonly = DB dari versi lebih baru (tampilan tetap diberikan bila bisa); corrupt = JSON rusak, bentuk salah, atau versi tak terpakai. */
export type DbStatus = "valid" | "readonly" | "corrupt"

export interface ViewFolder {
  id: string
  name: string
  /** Hanya KALA. */
  parentId?: string
}

/** Satu file media. Kolom opsional hanya ada bila app asal menyimpannya dan nilainya bukan bawaan. */
export interface ViewFile {
  /** NATA: nama file (kunci sortedPhotos). RONA dan KALA: path relatif terhadap root folder project, pemisah `/`, apa adanya dari DB. */
  path: string
  /** `id` di `folders`: folder sortir (NATA) atau folder bin (KALA). */
  folder?: string
  /** 1 sampai 5; tidak ada = 0. Hanya RONA. */
  rating?: 1 | 2 | 3 | 4 | 5
  /** Preset atau hex kanonik `#rrggbb`; nilai lain (huruf besar, tiga digit, nama tak dikenal) dibuang dari tampilan. */
  colorLabel?: LabelColor
  flag?: "pick" | "reject"
  keywords?: string[]
  /** Hanya RONA: file asli sudah tidak ditemukan. */
  missing?: true
}

/** Tampilan netral yang sama untuk ketiga app. */
export interface ProjectDbView {
  app: DbApp
  /** Versi format DB apa adanya, mis. "2.0", "2" (RONA schemaVersion), "5". */
  version: string
  name?: string
  folders: ViewFolder[]
  files: ViewFile[]
}

export interface ProjectDbResult {
  status: DbStatus
  /** Ada bila status valid, atau readonly dan isinya masih terbaca. */
  view?: ProjectDbView
}
