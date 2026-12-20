/** The photos that are not pinned in view (the initial and the reset value). */
export const NO_PINNED: ReadonlySet<string> = new Set()

/** The app that wrote the catalog, as the user knows it. */
export const APP_NAME = { "nata-sort": "NATA", "rona-photo": "RONA", "kala-video": "KALA" } as const

/** The text of an unexpected failure that is not an `Error` (data, not a translated word). */
export const UNKNOWN_ERROR = "Unknown error"

/** The batch message when some photos failed. */
export const BATCH_WITH_FAILED = "toast.batchProcessedFailed"

/** Quick sorts in a row are written to the folder collections once, after this pause. */
export const COLLECTION_SYNC_DELAY_MS = 400
