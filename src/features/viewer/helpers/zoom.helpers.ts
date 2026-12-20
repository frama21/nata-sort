import { MAX_SCALE, MIN_SCALE } from "../constants"

/**
 * Keeps a zoom scale inside the allowed range.
 * @param s - The wanted scale.
 * @returns The scale limited to the minimum and maximum.
 */
export const clampScale = (s: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s))

/**
 * The distance between two touch points.
 * @param a - The first touch.
 * @param b - The second touch.
 * @returns The distance in px.
 */
export const touchDistance = (a: { clientX: number; clientY: number }, b: { clientX: number; clientY: number }) =>
  Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
