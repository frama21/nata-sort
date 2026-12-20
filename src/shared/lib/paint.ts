import type { CSSProperties } from "react"

import { isHexColor, readableOn, rgbToHex } from "@/core/project"

/**
 * How to paint a stored colour: a preset (`bg-folder-N`) is a token class, a custom colour is inline style, and
 * only after `isHexColor` (nothing unvalidated reaches CSS). Text on a custom colour is black or white, whichever
 * reads better.
 * @param color A folder's `color`: a preset class or a canonical hex.
 * @returns The class to add and the inline style (a hex only).
 */
export const folderPaint = (color: string): { className?: string; style?: CSSProperties } =>
  isHexColor(color) ? { style: { backgroundColor: color, color: readableOn(color) } } : { className: color }

/** The colour the picker opens with while no custom colour is chosen yet (teal). Built, not a literal: components hold no colour literals. */
export const CUSTOM_COLOR_START = rgbToHex({ r: 20, g: 184, b: 166 })
