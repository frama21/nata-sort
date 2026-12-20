import type { MouseEvent } from "react"

/** Where the cursor is over the drawn photo, and the photo's drawn size, in px. */
export interface LoupeState {
  x: number
  y: number
  w: number
  h: number
  cx: number
  cy: number
}

export interface Loupe {
  loupe: LoupeState | null
  updateLoupe: (e: MouseEvent<HTMLImageElement>) => void
  hideLoupe: () => void
}
