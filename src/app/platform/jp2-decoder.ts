// JPEG 2000 with NATA's own engine (hayro-jpeg2000). Loaded by the image worker only when such a file is met.
import { badSize, MAX_PIXELS, type ImageFileDecoder, type Pixels } from "./decoded-image"
import createNataJp2, { type Jp2Image } from "./engines/jp2/nata-jp2.mjs"

/**
 * The engine's samples (interleaved, native range) as 8-bit RGBA: grey or RGB with or without alpha, and CMYK.
 * @param image The decoded image.
 * @returns The pixels, or `null` for a layout that would come out in wrong colours.
 */
const toPixels = ({ data: samples, width, height, components, bitsPerSample, colorSpace, hasAlpha }: Jp2Image) => {
  const colors = colorSpace === "cmyk" ? 4 : colorSpace === "grey" ? 1 : colorSpace === "srgb" ? 3 : 0
  if (!colors || components !== colors + (hasAlpha ? 1 : 0)) return null
  const max = 2 ** bitsPerSample - 1
  const scale = 255 / max
  const data = new Uint8ClampedArray(width * height * 4).fill(255)
  const [green, blue] = colors === 1 ? [0, 0] : [1, 2]
  for (let out = 0, at = 0; out < data.length; out += 4, at += components) {
    if (colors === 4) {
      // No colour management here: the plain inverse of the inks.
      const white = (1 - samples[at + 3] / max) * 255
      data[out] = (1 - samples[at] / max) * white
      data[out + 1] = (1 - samples[at + 1] / max) * white
      data[out + 2] = (1 - samples[at + 2] / max) * white
    } else {
      data[out] = samples[at] * scale
      data[out + 1] = samples[at + green] * scale
      data[out + 2] = samples[at + blue] * scale
    }
    if (hasAlpha) data[out + 3] = samples[at + colors] * scale
  }
  return { data, width, height } satisfies Pixels
}

/**
 * The embedded profile, when it describes the pixels that come out (RGB or grey, not the inks of a CMYK file).
 * @param icc The profile of the file.
 * @returns It, or `undefined`.
 */
const usableProfile = (icc: Uint8Array | null): Uint8Array | undefined => {
  const space = icc && String.fromCharCode(...icc.subarray(16, 20))
  return space === "RGB " || space === "GRAY" ? icc! : undefined
}

/**
 * Decode a JPEG 2000 file, at the smallest resolution level that still has `maxDim` px.
 * @param file The file.
 * @param maxDim Longest side asked for; 0 asks for the size only.
 * @returns The image, or `null`.
 * @throws {Error} For a damaged, truncated or unsupported file.
 */
export const decodeJp2: ImageFileDecoder = async (file, maxDim) => {
  const data = new Uint8Array(await file.arrayBuffer())
  const engine = await createNataJp2()
  const { width, height, resolutions } = engine.info(data)
  if (badSize(width, height)) return null
  if (!maxDim) return { width, height }

  let reduce = 0
  while (reduce < resolutions - 1 && Math.max(width, height) / 2 ** (reduce + 1) >= maxDim) reduce++
  const image = engine.decode(data, { reduce, maxPixels: MAX_PIXELS })
  const pixels = toPixels(image)
  return pixels && { width, height, pixels, icc: usableProfile(image.iccProfile) }
}
