import type { NavTrack } from "../types/index.ts"

/** How many photos are prepared in the direction of travel. */
export const AHEAD = 3
/** Consecutive steps back (each within `RUN_GAP_MS` of the last) that make the window face backwards. */
export const BACK_RUN = 2
export const RUN_GAP_MS = 600

export const NO_TRACK: NavTrack = { direction: "forward", run: 0, last: 0, at: 0 }
