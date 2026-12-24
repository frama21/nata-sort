// JPEG XL with NATA's own engine, for browsers that cannot show it. Loaded by the image worker only then.
import { badSize, MAX_PIXELS, type ImageFileDecoder } from "./decoded-image"
import createNataJxl from "./engines/jxl/nata-jxl.mjs"

/**
 * Decode a JPEG XL file (the first frame of an animation), upright.
 * @param file The file.
 * @param maxDim Longest side asked for; 0 asks for the size only.
 * @returns The image, or `null`.
 * @throws {Error} For a damaged, truncated or too large file.
 */
export const decodeJxl: ImageFileDecoder = async (file, maxDim) => {
  const data = new Uint8Array(await file.arrayBuffer())
  // A fresh instance per file: its memory goes with it, and a crash cannot poison the next file.
  const jxl = await createNataJxl()
  const info = jxl.info(data, MAX_PIXELS)
  const turned = info.orientation >= 5
  const width = turned ? info.height : info.width
  const height = turned ? info.width : info.height
  if (badSize(width, height)) return null
  if (!maxDim) return { width, height }

  const image = jxl.decode(data, { format: "u8", channels: 4, applyOrientation: true, maxPixels: MAX_PIXELS })
  const samples = image.data as Uint8Array
  return {
    width,
    height,
    pixels: {
      data: new Uint8ClampedArray(samples.buffer as ArrayBuffer, samples.byteOffset, samples.byteLength),
      width: image.width,
      height: image.height
    },
    // A grey profile does not describe the RGBA the pixels were widened to.
    icc: info.channels === 1 ? undefined : (image.iccProfile ?? undefined)
  }
}
