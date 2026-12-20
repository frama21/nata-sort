/** Page size of a list call when `limit` is not given. */
export const DEFAULT_LIMIT = 200
/** Largest page a list call may ask for. */
export const MAX_LIMIT = 1000
/** More names than this in one call is refused. */
export const MAX_NAMES = 5000
/** The flags a call may filter by or set. */
export const FLAGS = ["pick", "reject", "none"] as const
