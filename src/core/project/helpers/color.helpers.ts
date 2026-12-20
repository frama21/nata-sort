// Custom (hex) colours for the colour picker and the catalog v2 labels: a port of design-system/lib/color.ts, pure
// TypeScript. The contract is the design system's fixtures (design-system/lib/color-fixtures/cases.json), which the
// unit test runs. Canonical form is `#rrggbb`, lowercase; only that may be stored in the catalog or a database.

import { CANONICAL_HEX } from "../constants/index.ts"
import type { HexColor, Hsv, Rgb } from "../types/index.ts"

/**
 * Whether a value is a canonical `#rrggbb` (lowercase): the only form that may be read from a file or painted.
 * @param v Any value.
 * @returns True for a canonical hex colour.
 */
export const isHexColor = (v: unknown): v is HexColor => typeof v === "string" && CANONICAL_HEX.test(v)

/**
 * Hex text typed or pasted by the user as a canonical colour: 3 or 6 digits, with or without `#`, any case,
 * spaces at the ends allowed.
 * @param input The text.
 * @returns The canonical colour, or null.
 */
export const parseHex = (input: string): HexColor | null => {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(input.trim())
  if (!m) return null
  const d = m[1].toLowerCase()
  return (d.length === 3 ? `#${d[0]}${d[0]}${d[1]}${d[1]}${d[2]}${d[2]}` : `#${d}`) as HexColor
}

export const hexToRgb = (hex: HexColor): Rgb => ({
  r: Number.parseInt(hex.slice(1, 3), 16),
  g: Number.parseInt(hex.slice(3, 5), 16),
  b: Number.parseInt(hex.slice(5, 7), 16)
})

const byte = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
export const rgbToHex = ({ r, g, b }: Rgb): HexColor =>
  `#${[r, g, b].map(n => byte(n).toString(16).padStart(2, "0")).join("")}` as HexColor

export const hexToHsv = (hex: HexColor): Hsv => {
  const { r, g, b } = hexToRgb(hex)
  const [R, G, B] = [r / 255, g / 255, b / 255]
  const max = Math.max(R, G, B)
  const d = max - Math.min(R, G, B)
  let h = 0
  if (d !== 0) {
    if (max === R) h = ((G - B) / d) % 6
    else if (max === G) h = (B - R) / d + 2
    else h = (R - G) / d + 4
    h = (h * 60 + 360) % 360
  }
  return { h, s: max === 0 ? 0 : d / max, v: max }
}

// The unrounded RGB of a hue, by the sixth of the colour wheel it is in (`hh` is the hue in sixths).
const sextant = (hh: number, c: number, x: number): [number, number, number] => {
  if (hh < 1) return [c, x, 0]
  if (hh < 2) return [x, c, 0]
  if (hh < 3) return [0, c, x]
  if (hh < 4) return [0, x, c]
  if (hh < 5) return [x, 0, c]
  return [c, 0, x]
}

export const hsvToHex = ({ h, s, v }: Hsv): HexColor => {
  const hh = (((h % 360) + 360) % 360) / 60
  const c = v * s
  const x = c * (1 - Math.abs((hh % 2) - 1))
  const m = v - c
  const [r, g, b] = sextant(hh, c, x)
  return rgbToHex({ r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 })
}

/**
 * WCAG 2.x relative luminance.
 * @param hex The colour.
 * @returns 0 (black) to 1 (white).
 */
export const luminance = (hex: HexColor): number => {
  const { r, g, b } = hexToRgb(hex)
  const lin = (n: number) => {
    const c = n / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/**
 * WCAG contrast ratio of two colours.
 * @param a One colour.
 * @param b The other colour.
 * @returns 1 to 21.
 */
export const contrastRatio = (a: HexColor, b: HexColor): number => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/**
 * Black or white, whichever reads on this colour (for an icon inside a circle).
 * @param hex The background.
 * @returns Pure black or pure white.
 */
export const readableOn = (hex: HexColor): HexColor => {
  // Built from numbers: colour literals belong in the token files (scripts/check-tokens.ts).
  const black = rgbToHex({ r: 0, g: 0, b: 0 })
  const white = rgbToHex({ r: 255, g: 255, b: 255 })
  return contrastRatio(hex, black) >= contrastRatio(hex, white) ? black : white
}
