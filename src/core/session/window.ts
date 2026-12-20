// The photos worth preparing around the one in view. Sorting is mostly forward, so the window leans forward
// ([-1, current, +1, +2, +3]); when the user steps back twice in a row it flips ([-3, -2, -1, current, +1]).
// Everything here is pure: positions are indices into `photos`, `visible` the ascending indices the filter lets through.
import { stepVisible } from "./filter"

export type NavDirection = "forward" | "backward"

/** How many photos are prepared in the direction of travel. */
export const AHEAD = 3
/** Consecutive steps back (each within `RUN_GAP_MS` of the last) that make the window face backwards. */
export const BACK_RUN = 2
export const RUN_GAP_MS = 600

/** What the tracker remembers between moves. */
export interface NavTrack {
  direction: NavDirection
  /** Consecutive single steps in the same direction. */
  run: number
  /** The last step: 1 forward, -1 back, 0 a jump or none yet. */
  last: -1 | 0 | 1
  at: number
}

export const NO_TRACK: NavTrack = { direction: "forward", run: 0, last: 0, at: 0 }

/**
 * The tracker after the current photo moved from one place in the visible list to another. Any step forward faces
 * forward at once; facing back needs `BACK_RUN` steps back in a row; a jump (more than one place, or from or to a
 * photo out of view) keeps the direction and ends the run.
 * @param prev The tracker before the move.
 * @param fromPos Position in the visible list before the move (-1 when it was out of view).
 * @param toPos Position in the visible list after the move (-1 when it is out of view).
 * @param now Time of the move in ms.
 * @returns The tracker after the move.
 */
export const trackNav = (prev: NavTrack, fromPos: number, toPos: number, now: number): NavTrack => {
  if (fromPos === toPos) return prev
  if (fromPos < 0 || toPos < 0 || Math.abs(toPos - fromPos) > 1) return { ...prev, run: 0, last: 0, at: now }
  const step = toPos > fromPos ? 1 : -1
  const run = step === prev.last && now - prev.at <= RUN_GAP_MS ? prev.run + 1 : 1
  const direction: NavDirection = step === 1 ? "forward" : run >= BACK_RUN ? "backward" : prev.direction
  return { direction, run, last: step, at: now }
}

const walk = (visible: readonly number[], from: number, dir: 1 | -1, n: number): number[] => {
  const out: number[] = []
  let at: number | null = from
  for (let i = 0; i < n && at !== null; i++) {
    at = stepVisible(visible, at, dir)
    if (at !== null) out.push(at)
  }
  return out
}

/**
 * The indices to prepare, most urgent first: the photo in view, the next one in the direction of travel, the one
 * behind it, then the rest of the lookahead. Forward that is `[current, +1, -1, +2, +3]`, backward
 * `[current, -1, +1, -2, -3]`. Photos the filter hides are skipped, and the ends of the list simply give fewer.
 * @param visible Ascending indices in view.
 * @param current The index in view (need not be in `visible`).
 * @param direction The way the user is going.
 * @param lookahead How many photos to prepare in the direction of travel (`AHEAD` unless photos are too big for that).
 * @returns Distinct indices, urgent first.
 */
export const navWindow = (
  visible: readonly number[],
  current: number,
  direction: NavDirection,
  lookahead = AHEAD
): number[] => {
  const dir = direction === "forward" ? 1 : -1
  const ahead = walk(visible, current, dir, lookahead)
  const behind = walk(visible, current, dir === 1 ? -1 : 1, 1)
  return [current, ...ahead.slice(0, 1), ...behind, ...ahead.slice(1)]
}
