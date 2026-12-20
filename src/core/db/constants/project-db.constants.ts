import type { DbApp, ProjectDbResult } from "../types/index.ts"

/** Database file names per app, in the order to try them: the first, then older names (NATA only). */
export const PROJECT_DB_FILES: Record<DbApp, string[]> = {
  nata: [".nata-sort-db.json", "nata-sort-db.json", "nata-photo-db.json", "photo-sorter-db.json"],
  rona: [".rona-db.json"], // directory mode only; OPFS mode has no file in the folder, so others cannot read it
  kala: [".kala-video-db.json"]
}

/** The newest version each app knows; anything newer is `readonly`. */
export const KNOWN_DB_VERSION = { nata: 2, rona: 2, kala: 5 } as const

/** The label colour names a RONA database may hold. */
export const LABELS: string[] = ["red", "yellow", "green", "blue", "purple"]

/** The result for a damaged, misshapen or unused-version database. */
export const CORRUPT: ProjectDbResult = { status: "corrupt" }
