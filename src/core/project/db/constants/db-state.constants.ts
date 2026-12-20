// Dot-prefixed so file managers hide it by default.
export const DB_FILENAME = ".nata-sort-db.json"
// Earlier database filenames (newest first). Read as a fallback so users who sorted
// under an old name keep their project state; the next write re-saves it under DB_FILENAME.
export const LEGACY_DB_FILENAMES = ["nata-sort-db.json", "nata-photo-db.json", "photo-sorter-db.json"]
// Bumped to 2.0: sortedPhotos is now keyed by file name (not array index) and
// SortOperation is a slim, handle-free record. Older 1.0 databases are not
// compatible and will start fresh (with a visible warning).
export const DB_VERSION = "2.0"

export const MAX_OPERATIONS = 50
// A database written by a NEWER major version is never replaced: an older NATA (a cached PWA) must not
// destroy what a newer one saved.
export const DB_MAJOR = Number.parseInt(DB_VERSION, 10)

// The database file lives inside the user's chosen folder, so it is untrusted
// input: it may be corrupt, or crafted by whoever can write to that folder.
// These guard against prototype pollution and unbounded-memory when the file
// is read back in.
export const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"])
export const MAX_SORTED_ENTRIES = 100_000
export const MAX_METADATA_ENTRIES = 100_000
export const MAX_FOLDERS = 1_000
export const MAX_COLLECTION_FILES = 100_000

/** `loadProjectState` found a database from a newer major version: it must not be replaced. */
export const NEWER = Symbol("newer")
/** `loadProjectState` found an unusable database but could not copy it aside: it must not be replaced. */
export const NOT_BACKED_UP = Symbol("not-backed-up")
