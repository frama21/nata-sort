import type { LabelColor } from "../../catalog/index.ts"

export type DbApp = "nata" | "rona" | "kala"

/** `valid` is readable; `readonly` comes from a newer version (the view is given when it can be); `corrupt` is damaged, misshapen or an unused version. */
export type DbStatus = "valid" | "readonly" | "corrupt"

export interface ViewFolder {
  id: string
  name: string
  /** KALA only. */
  parentId?: string
}

/** One media file. Optional fields exist only when the source app stores them and the value is not the default. */
export interface ViewFile {
  /** NATA: the file name (key of sortedPhotos). RONA and KALA: the path stored in the database, as is. */
  path: string
  /** An `id` in `folders`: a sort folder (NATA) or a bin folder (KALA). */
  folder?: string
  /** 1 to 5; absent means 0. RONA only. */
  rating?: 1 | 2 | 3 | 4 | 5
  colorLabel?: LabelColor
  flag?: "pick" | "reject"
  keywords?: string[]
  /** RONA only: the original file is no longer found. */
  missing?: true
}

/** The neutral view, the same for the three apps. */
export interface ProjectDbView {
  app: DbApp
  /** The database's format version as stored, e.g. "2.0", "2" (RONA schemaVersion), "5". */
  version: string
  name?: string
  folders: ViewFolder[]
  files: ViewFile[]
}

export interface ProjectDbResult {
  status: DbStatus
  /** Present when `valid`, or `readonly` and still readable. */
  view?: ProjectDbView
}

/** A parsed JSON object of unknown content. */
export type Obj = Record<string, unknown>
