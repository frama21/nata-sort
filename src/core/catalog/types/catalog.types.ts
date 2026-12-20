import type { HexColor } from "../../project/index.ts"
import type { CATALOG_SCHEMA_VERSION } from "../constants/index.ts"

export type Rating = 0 | 1 | 2 | 3 | 4 | 5
/** The five preset colour labels; any other label is a custom colour `#rrggbb`. */
export type PresetLabel = "red" | "yellow" | "green" | "blue" | "purple"
/** A label as the catalog stores it (v2): a preset or a canonical hex. */
export type LabelColor = PresetLabel | HexColor
/** `pick`, `reject` or no flag. */
export type Flag = "pick" | "reject" | null

/** What the apps share about one media file. App-only data (edits, timeline, operations) does not belong here. */
export interface CatalogFile {
  /** Path relative to the project root: a hint only, the identity is `fp`. */
  path: string
  size: number
  /** Modification time, epoch milliseconds. */
  mtime: number
  /** Fingerprint: size plus a hash of three 64 KB samples. */
  fp: string
  rating: Rating
  colorLabel: LabelColor | null
  flag: Flag
  keywords: string[]
  /** Not found when the folder was opened; its metadata is kept. */
  missing?: boolean
  /** The file this one was made from (an export), kept even when the source is gone. Never changed by NATA. */
  source?: CatalogSource
}

/** Link to the source file of an exported file. */
export interface CatalogSource {
  path: string
  fp: string
  /** The app that made the file (the writer id, e.g. `rona-photo`). */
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
  /** 1 when read from an older file; 2 once this build has written it. */
  schemaVersion: 1 | typeof CATALOG_SCHEMA_VERSION
  /** Goes up by 1 on every write; used to detect a concurrent write. */
  revision: number
  updatedAt: string
  writer: { app: "nata-sort" | "rona-photo" | "kala-video"; version: string }
  /** Keyed by file id (UUID). */
  files: Record<string, CatalogFile>
  collections: CatalogCollection[]
  /** Unknown keys are kept when the file is rewritten. */
  ext: Record<string, unknown>
}

/** `valid` may be read and written; `readonly` has a newer schema (read only, never write); `corrupt` must not be overwritten. */
export type CatalogStatus = "valid" | "readonly" | "corrupt"

/** What reading the catalog found: no file yet, or its status and (when valid or readonly) its content. */
export type CatalogRead =
  { status: "none"; catalog: null; text: null } | { status: CatalogStatus; catalog: Catalog | null; text: string }

/** Why a write did not happen: the catalog must not be changed. */
export type CatalogWrite = "written" | "readonly" | "corrupt"
