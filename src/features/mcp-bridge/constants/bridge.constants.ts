/** A message from the server larger than this is ignored (mirrors the server's own limit for the tab's messages). */
export const MAX_MESSAGE_CHARS = 2 * 1024 * 1024

/** Pauses between connection attempts (ms); the last one repeats. */
export const RETRY_MS = [1000, 2000, 5000, 10_000]

/** The server closes a second tab with this code. */
export const ANOTHER_TAB = 4001
