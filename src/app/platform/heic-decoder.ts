// HEIC/HEIF/HIF without a decoder of our own: NATA reads the container (heif-reader.ts), the device decodes the
// pictures. Loaded by the image worker only when such a file is met.
import { badSize, type DecodedImage, type Pixels } from "./decoded-image"
import { place } from "./heif-geometry"
import { decodeHevc, UNSUPPORTED } from "./heif-hevc"
import { readHeif, type HeifFile, type HeifPicture } from "./heif-reader"

/** A request up to this size (the grid's) may be answered by the thumbnail stored in the file. */
const THUMBNAIL_FOR = 512
/** The smallest stored thumbnail that still looks good in a tile; iPhones store 320 x 240. */
const THUMBNAIL_MIN = 320

const uprightSize = ({ width, height, transforms }: HeifPicture) => place(width, height, transforms)

/**
 * The stored thumbnail, when it will do: large enough, and of the picture's shape (one with black bars or a crop is
 * not used).
 * @param file The read file.
 * @returns It, or `undefined`.
 */
const usableThumbnail = ({ primary, thumbnail }: HeifFile): HeifPicture | undefined => {
  if (!thumbnail || thumbnail.codec !== "hvc1" || badSize(thumbnail.width, thumbnail.height)) return
  const small = uprightSize(thumbnail)
  const full = uprightSize(primary)
  if (Math.max(small.width, small.height) < THUMBNAIL_MIN) return
  if (Math.abs((small.width * full.height) / (small.height * full.width) - 1) <= 0.02) return thumbnail
}

/**
 * The picture as the browser itself shows it: Safari reads HEIC, and every browser the AV1 pictures (AVIF) some
 * `.heif` files hold. It comes out upright and in sRGB.
 * @param file The file.
 * @param maxDim Longest side asked for.
 * @returns The pixels, at most `maxDim` long, or `null` when the browser cannot read the file.
 */
const browserPixels = async (file: File, maxDim: number): Promise<Pixels | null> => {
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) return null
  try {
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const context = new OffscreenCanvas(width, height).getContext("2d")
    if (!context) return null
    context.drawImage(bitmap, 0, 0, width, height)
    return context.getImageData(0, 0, width, height)
  } finally {
    bitmap.close()
  }
}

/**
 * Decode the primary image of a HEIC file.
 * @param file The file.
 * @param maxDim Longest side asked for; 0 asks for the size only, which needs no decoder.
 * @returns The image, `"unsupported"` when this device cannot decode its codec, or `null` for a damaged file.
 */
export const decodeHeic = async (
  file: File,
  maxDim: number
): Promise<DecodedImage | typeof UNSUPPORTED | null> => {
  const heif = await readHeif(file)
  if (!heif) return null
  const { width, height } = uprightSize(heif.primary)
  if (badSize(width, height) || badSize(heif.primary.width, heif.primary.height)) return null
  if (!maxDim) return { width, height }
  const native = await browserPixels(file, maxDim)
  if (native) return { width, height, pixels: native }
  // Another codec the browser does not read either.
  if (heif.primary.codec !== "hvc1") return UNSUPPORTED
  const small = maxDim <= THUMBNAIL_FOR ? usableThumbnail(heif) : undefined
  if (small) {
    const pixels = await decodeHevc(small, maxDim)
    if (pixels && pixels !== UNSUPPORTED) return { width, height, pixels, icc: small.icc ?? heif.primary.icc }
  }
  const pixels = await decodeHevc(heif.primary, maxDim)
  if (pixels === UNSUPPORTED) return UNSUPPORTED
  return pixels && { width, height, pixels, icc: heif.primary.icc }
}
