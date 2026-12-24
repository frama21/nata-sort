// The colour spaces of TIFF that are not RGB and need arithmetic: CIE Lab, and CMYK through its ICC profile.

/** Red, green and blue, 0-255. */
export type Rgb = [number, number, number]

/** The sRGB transfer curve, looked up: a power per sample would be slow for a large scan. */
const GAMMA = Uint8ClampedArray.from({ length: 4096 }, (_, i) => {
  const c = i / 4095
  return 255 * (c <= 0.003_130_8 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)
})
const gamma = (c: number): number => GAMMA[c <= 0 ? 0 : c >= 1 ? 4095 : Math.round(c * 4095)]

const curve = (t: number): number => (t > 6 / 29 ? t * t * t : 3 * (6 / 29) ** 2 * (t - 4 / 29))

/**
 * CIE L*a*b* (white point D50, as TIFF and ICC profiles use it) to sRGB.
 * @param L Lightness, 0 to 100.
 * @param a Green to red, about -128 to 127.
 * @param b Blue to yellow.
 * @returns The sRGB colour.
 */
export const labToRgb = (L: number, a: number, b: number): Rgb => {
  const fy = (L + 16) / 116
  const x = 0.964_22 * curve(fy + a / 500)
  const y = curve(fy)
  const z = 0.825_21 * curve(fy - b / 200)
  // XYZ D50 to linear sRGB, adapted (Bradford).
  return [
    gamma(3.133_856_1 * x - 1.616_866_7 * y - 0.490_614_6 * z),
    gamma(-0.978_768_4 * x + 1.916_141_5 * y + 0.033_454 * z),
    gamma(0.071_945_3 * x - 0.228_991_4 * y + 1.405_242_7 * z)
  ]
}

/** Ink amounts, each 0-255, to sRGB. */
export type InkToRgb = (c: number, m: number, y: number, k: number) => Rgb

/**
 * The value of a table between its two neighbouring entries.
 * @param table At least two entries.
 * @param value Where, 0 to 1.
 * @returns The value there.
 */
const onCurve = (table: Float32Array, value: number): number => {
  const at = value * (table.length - 1)
  const low = Math.min(Math.floor(at), table.length - 2)
  return table[low] + (table[low + 1] - table[low]) * (at - low)
}

/**
 * The device-to-Lab table (`A2B0`) of a CMYK ICC profile, of the 8 or 16 bit kind that print profiles carry.
 * @param icc The profile.
 * @returns The conversion, or `undefined` for a profile of another kind or a damaged one.
 */
export const cmykProfile = (icc: Uint8Array): InkToRgb | undefined => {
  if (icc.length < 132) return
  const view = new DataView(icc.buffer, icc.byteOffset, icc.byteLength)
  const text = (at: number) => String.fromCharCode(...icc.subarray(at, at + 4))
  if (text(16) !== "CMYK" || text(20) !== "Lab ") return
  let tag = 0
  for (let i = 0, at = 132; i < view.getUint32(128) && at + 12 <= icc.length; i++, at += 12) {
    if (text(at) === "A2B0") tag = view.getUint32(at + 4)
  }
  if (!tag || tag + 52 > icc.length) return
  const wide = text(tag) === "mft2"
  if (!wide && text(tag) !== "mft1") return
  const [inputs, outputs, grid] = icc.subarray(tag + 8, tag + 11)
  const inSize = wide ? view.getUint16(tag + 48) : 256
  const outSize = wide ? view.getUint16(tag + 50) : 256
  const size = wide ? 2 : 1
  let at = tag + (wide ? 52 : 48)
  const cells = grid ** 4 * 3
  if (inputs !== 4 || outputs !== 3 || grid < 2 || inSize < 2 || outSize < 2) return
  if (at + (4 * inSize + cells + 3 * outSize) * size > icc.length) return
  const table = (length: number): Float32Array => {
    const values = new Float32Array(length)
    for (let i = 0; i < length; i++, at += size) values[i] = wide ? view.getUint16(at) / 65_535 : icc[at] / 255
    return values
  }
  const curves = [0, 1, 2, 3].map(() => table(inSize))
  const clut = table(cells)
  const outCurves = [0, 1, 2].map(() => table(outSize))

  // Each 8-bit ink value's place in the grid, per channel.
  const places = curves.map(c => Float32Array.from({ length: 256 }, (_, v) => onCurve(c, v / 255) * (grid - 1)))
  const steps = [grid ** 3 * 3, grid ** 2 * 3, grid * 3, 3]
  // ICC's Lab numbers: version 2 puts L = 100 at 0xFF00 in 16 bit, and a = 0 at 0x8000.
  const lightness = wide ? (100 * 65_535) / 65_280 : 100
  const color = wide ? 65_535 / 256 : 255
  const at4 = [0, 0, 0, 0]
  const part = [0, 0, 0, 0]
  let lastKey = -1
  let last: Rgb = [0, 0, 0]
  return (c, m, y, k) => {
    const key = c * 16_777_216 + m * 65_536 + y * 256 + k
    if (key === lastKey) return last
    lastKey = key
    let base = 0
    for (let i = 0; i < 4; i++) {
      const place = places[i][i === 0 ? c : i === 1 ? m : i === 2 ? y : k]
      at4[i] = Math.min(Math.floor(place), grid - 2)
      part[i] = place - at4[i]
      base += at4[i] * steps[i]
    }
    let L = 0
    let a = 0
    let b = 0
    for (let corner = 0; corner < 16; corner++) {
      let weight = 1
      let cell = base
      for (let i = 0; i < 4; i++) {
        const high = corner & (1 << i)
        weight *= high ? part[i] : 1 - part[i]
        if (high) cell += steps[i]
      }
      if (!weight) continue
      L += weight * clut[cell]
      a += weight * clut[cell + 1]
      b += weight * clut[cell + 2]
    }
    last = labToRgb(
      onCurve(outCurves[0], L) * lightness,
      onCurve(outCurves[1], a) * color - 128,
      onCurve(outCurves[2], b) * color - 128
    )
    return last
  }
}
