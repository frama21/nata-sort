// What the three image decoders (HEIC, TIFF, JPEG 2000) answer, and the limit they all keep.

/**
 * The biggest picture that is decoded. The header is checked against it before any pixel memory is allocated, so a
 * file that claims a huge size cannot take the tab down. 200 megapixels is above any camera (the largest are about
 * 150) and costs about 800 MB as RGBA while one image is being decoded.
 */
export const MAX_PIXELS = 200_000_000

/** The biggest file that is read: the decoders need all of it in memory. A 16-bit RGB scan of 178 megapixels fits. */
export const MAX_FILE_BYTES = 1024 ** 3

/**
 * Whether a header's size must be refused: empty, not a number or over `MAX_PIXELS`.
 * @param width Width the header claims.
 * @param height Height the header claims.
 * @returns True when the picture must not be decoded.
 */
export const badSize = (width: number, height: number): boolean =>
  !(width > 0 && height > 0 && width * height <= MAX_PIXELS)

/** Decoded 8-bit RGBA pixels, possibly smaller than the original and not yet turned upright. */
export interface Pixels {
  data: Uint8ClampedArray<ArrayBuffer>
  width: number
  height: number
}

/** A decoded image. `width` and `height` are those of the upright original. */
export interface DecodedImage {
  width: number
  height: number
  /** Absent when only the size was asked for. */
  pixels?: Pixels
  /** EXIF orientation that stands the pixels upright, when the decoder has not already. */
  orientation?: number
  /** The file's colour profile; the pixels are still in its colours. */
  icc?: Uint8Array
}

/** Decodes one image file, at least `maxDim` px on the long side when it has that; 0 asks for the size only. */
export type ImageFileDecoder = (file: File, maxDim: number) => Promise<DecodedImage | null>
