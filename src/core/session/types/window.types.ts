export type NavDirection = "forward" | "backward"

/** What the tracker remembers between moves. */
export interface NavTrack {
  direction: NavDirection
  /** Consecutive single steps in the same direction. */
  run: number
  /** The last step: 1 forward, -1 back, 0 a jump or none yet. */
  last: -1 | 0 | 1
  at: number
}
