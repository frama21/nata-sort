// The samples of a TIFF page turned into 8-bit RGBA.
import type { Pixels } from "./decoded-image"
import { labToRgb, type InkToRgb } from "./tiff-color"

/** How the samples of one pixel are to be read (TIFF's PhotometricInterpretation and friends). */
export interface TiffLayout {
  photometric: number
  /** Bits of one sample. */
  bits: number
  samples: number
  /** SampleFormat: 1 unsigned (the default), 2 signed, 3 floating point. */
  format?: number
  /** SMinSampleValue and SMaxSampleValue: the values that are black and white. */
  range?: [number, number]
  /** The CMYK colour profile's conversion. */
  ink?: InkToRgb
  /** ExtraSamples of the sample after the colour ones: 1 premultiplied alpha, 2 plain alpha. */
  alpha?: number
  /** For palette images: all reds, then all greens, then all blues, 16 bit. */
  colorMap?: ArrayLike<number>
}

/** Colour samples per pixel: white-is-zero, black-is-zero, RGB, palette, CMYK, YCbCr, CIELab, ICCLab. */
export const COLOR_SAMPLES: Record<number, number> = { 0: 1, 1: 1, 2: 3, 3: 1, 5: 4, 6: 3, 8: 3, 9: 3 }

/**
 * The values that mean black and white: the file's own range, else 0..1 for floats and the whole type otherwise.
 * @param layout How the samples are to be read.
 * @returns Black and white.
 */
const limits = ({ bits, format, range }: TiffLayout): [number, number] => {
  if (range && range[1] > range[0]) return range
  if (format === 3) return [0, 1]
  return format === 2 ? [-(2 ** (bits - 1)), 2 ** (bits - 1) - 1] : [0, 2 ** bits - 1]
}

/**
 * A Lab pixel: a and b are signed numbers in CIELab (8), and offset by half the type in ICCLab (9).
 * @param src The interleaved samples.
 * @param at Where the pixel starts.
 * @param layout How to read them.
 * @returns The sRGB colour.
 */
const labAt = (
  src: ArrayLike<number>,
  at: number,
  { bits, photometric }: TiffLayout
): [number, number, number] => {
  const half = 2 ** (bits - 1)
  const unit = 2 ** (bits - 8)
  const ab = (v: number) => (photometric === 9 ? v - half : v >= half ? v - 2 * half : v) / unit
  return labToRgb((src[at] * 100) / (2 ** bits - 1), ab(src[at + 1]), ab(src[at + 2]))
}

/**
 * The function that reads one pixel as RGB.
 * @param src The interleaved samples.
 * @param layout How to read them.
 * @param level A sample value as 0-255.
 * @returns It, taking where the pixel starts; out of range values are clamped by the caller's array.
 */
const reader = (
  src: ArrayLike<number>,
  layout: TiffLayout,
  level: (value: number) => number
): ((at: number) => [number, number, number]) => {
  switch (layout.photometric) {
    case 0:
    case 1: {
      const invert = layout.photometric === 0
      return at => {
        const a = invert ? 255 - level(src[at]) : level(src[at])
        return [a, a, a]
      }
    }
    case 3: {
      const map = layout.colorMap!
      const colors = map.length / 3
      return at => {
        const index = src[at]
        return [map[index] >> 8, map[index + colors] >> 8, map[index + 2 * colors] >> 8]
      }
    }
    case 5: {
      const { ink } = layout
      if (ink) {
        const byte = (v: number) => Math.max(0, Math.min(255, Math.round(level(v))))
        return at => ink(byte(src[at]), byte(src[at + 1]), byte(src[at + 2]), byte(src[at + 3]))
      }
      return at => {
        const white = (255 - level(src[at + 3])) / 255
        return [
          (255 - level(src[at])) * white,
          (255 - level(src[at + 1])) * white,
          (255 - level(src[at + 2])) * white
        ]
      }
    }
    case 6:
      return at => {
        const y = level(src[at])
        const u = level(src[at + 1]) - 128
        const v = level(src[at + 2]) - 128
        return [y + 1.402 * v, y - 0.344_136 * u - 0.714_136 * v, y + 1.772 * u]
      }
    case 8:
    case 9:
      return at => labAt(src, at, layout)
  }
  return at => [level(src[at]), level(src[at + 1]), level(src[at + 2])]
}

/**
 * The pixels of a page as 8-bit RGBA.
 * @param src The interleaved samples, `layout.samples` per pixel.
 * @param width Page width.
 * @param height Page height.
 * @param layout How to read the samples.
 * @returns The pixels.
 */
export const tiffPixels = (src: ArrayLike<number>, width: number, height: number, layout: TiffLayout): Pixels => {
  const data = new Uint8ClampedArray(width * height * 4)
  const colors = COLOR_SAMPLES[layout.photometric]
  const [low, high] = limits(layout)
  const scale = 255 / (high - low)
  const level = (value: number) => (value - low) * scale
  const rgbAt = reader(src, layout, level)
  for (let out = 0, at = 0; out < data.length; out += 4, at += layout.samples) {
    let [red, green, blue] = rgbAt(at)
    let opacity = 255
    if (layout.alpha) {
      opacity = level(src[at + colors])
      if (layout.alpha === 1 && opacity > 0) {
        red = (red * 255) / opacity
        green = (green * 255) / opacity
        blue = (blue * 255) / opacity
      }
    }
    data[out] = red
    data[out + 1] = green
    data[out + 2] = blue
    data[out + 3] = opacity
  }
  return { data, width, height }
}
