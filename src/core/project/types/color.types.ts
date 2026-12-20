/** A custom colour in canonical form: `#` and six lowercase hex digits. */
export type HexColor = `#${string}`

export interface Rgb {
  r: number
  g: number
  b: number
}
/** `h` 0..360, `s` and `v` 0..1. */
export interface Hsv {
  h: number
  s: number
  v: number
}
