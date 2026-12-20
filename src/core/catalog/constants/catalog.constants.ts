/** The version this build writes. A v1 file is still read; a version above this one is `readonly`. */
export const CATALOG_SCHEMA_VERSION = 2

/** The shared catalog file in a project folder. */
export const CATALOG_FILENAME = ".creative-suite.json"

/** The previous valid catalog, kept by every write. */
export const BACKUP_FILENAME = ".creative-suite.json.bak"

/** The five preset colour labels; any other label is a custom colour `#rrggbb`. */
export const PRESET_LABELS: readonly string[] = ["red", "yellow", "green", "blue", "purple"]

/** The apps allowed to write the catalog. */
export const WRITERS: readonly string[] = ["nata-sort", "rona-photo", "kala-video"]

/** The per-file fields every app shares: the ones a three-way merge looks at. */
export const SHARED_FIELDS = [
  "path",
  "size",
  "mtime",
  "fp",
  "rating",
  "colorLabel",
  "flag",
  "keywords",
  "missing",
  "source"
] as const
