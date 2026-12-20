// Implementasi acuan warna custom (hex) untuk color picker dan label katalog v2. TypeScript murni tanpa dependensi.
// App boleh menyalin atau menulis ulang; kontraknya adalah fixture di `color-fixtures/cases.json`.
// Bentuk kanonik: `#rrggbb`, huruf kecil. Hanya itu yang boleh disimpan di katalog dan DB; semua yang lain ditolak.

/** Warna custom kanonik: `#` dan enam digit hex huruf kecil. */
export type HexColor = `#${string}`

const CANON = /^#[0-9a-f]{6}$/

/** True hanya untuk bentuk kanonik `#rrggbb` huruf kecil (apa yang boleh dibaca dari file). */
export const isHexColor = (v: unknown): v is HexColor => typeof v === "string" && CANON.test(v)

/**
 * Hex yang diketik atau ditempel user menjadi bentuk kanonik. Menerima 3 atau 6 digit, dengan atau tanpa `#`,
 * huruf besar atau kecil, dengan spasi di tepi. Selain itu null.
 */
export function parseHex(input: string): HexColor | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(input.trim())
  if (!m) return null
  const d = m[1]!.toLowerCase()
  return (d.length === 3 ? `#${d[0]}${d[0]}${d[1]}${d[1]}${d[2]}${d[2]}` : `#${d}`) as HexColor
}

export interface Rgb { r: number; g: number; b: number }
/** h 0..360, s dan v 0..1. */
export interface Hsv { h: number; s: number; v: number }

export const hexToRgb = (hex: HexColor): Rgb => ({
  r: parseInt(hex.slice(1, 3), 16),
  g: parseInt(hex.slice(3, 5), 16),
  b: parseInt(hex.slice(5, 7), 16)
})

const byte = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
export const rgbToHex = ({ r, g, b }: Rgb): HexColor =>
  `#${[r, g, b].map((n) => byte(n).toString(16).padStart(2, "0")).join("")}` as HexColor

export function hexToHsv(hex: HexColor): Hsv {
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

export function hsvToHex({ h, s, v }: Hsv): HexColor {
  const hh = (((h % 360) + 360) % 360) / 60
  const c = v * s
  const x = c * (1 - Math.abs((hh % 2) - 1))
  const m = v - c
  const [r, g, b] = hh < 1 ? [c, x, 0] : hh < 2 ? [x, c, 0] : hh < 3 ? [0, c, x] : hh < 4 ? [0, x, c] : hh < 5 ? [x, 0, c] : [c, 0, x]
  return rgbToHex({ r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 })
}

/** Luminans relatif WCAG 2.x. */
export function luminance(hex: HexColor): number {
  const { r, g, b } = hexToRgb(hex)
  const lin = (n: number) => { const c = n / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** Rasio kontras WCAG antara dua warna, 1 sampai 21. */
export function contrastRatio(a: HexColor, b: HexColor): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number]
  return (x + 0.05) / (y + 0.05)
}

/** Hitam atau putih, mana yang terbaca di atas warna ini (untuk ikon di dalam lingkaran). */
export const readableOn = (hex: HexColor): "#000000" | "#ffffff" =>
  contrastRatio(hex, "#000000") >= contrastRatio(hex, "#ffffff") ? "#000000" : "#ffffff"
