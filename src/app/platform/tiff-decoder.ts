// TIFF with geotiff (plain JavaScript). Loaded by the image worker only when such a file is met.
import { fromArrayBuffer, type GeoTIFF, type GeoTIFFImage } from "geotiff"

import { badSize, MAX_FILE_BYTES, type ImageFileDecoder } from "./decoded-image"
import "./tiff-ccitt" // adds the fax compressions to geotiff
import { cmykProfile } from "./tiff-color"
import { COLOR_SAMPLES, tiffPixels } from "./tiff-pixels"

/** Reduced copies looked for after the first page; a longer chain is somebody's page stack. */
const MAX_PAGES = 16

/**
 * The value of a tag, read from the file when it was not loaded with the directory.
 * @param image The page.
 * @param name Tag name.
 * @returns The value, or `undefined`.
 */
const tag = async (
  image: GeoTIFFImage,
  name: Parameters<GeoTIFFImage["fileDirectory"]["hasTag"]>[0]
  // oxlint-disable-next-line typescript/no-explicit-any -- a tag's type is its own
): Promise<any> => (image.fileDirectory.hasTag(name) ? image.fileDirectory.loadValue(name) : undefined)

/**
 * Unsigned integers of up to 32 bits, signed ones of whole bytes, and floating point.
 * @param bits Bits of one sample.
 * @param format SampleFormat.
 * @returns Whether such samples are read.
 */
const readable = (bits: number, format: number): boolean => {
  if (format === 3) return bits === 16 || bits === 32 || bits === 64
  if (format === 2) return bits === 8 || bits === 16 || bits === 32
  // 17 to 31 bits are not: geotiff unpacks them into four bytes and then reads them by their packed length.
  return format === 1 && ((bits >= 1 && bits <= 16) || bits === 32)
}

/**
 * Turn each 16-bit number's two bytes around.
 * @param raster The numbers, changed in place.
 */
const swapBytes = (raster: Uint16Array): void => {
  for (let i = 0; i < raster.length; i++) raster[i] = (raster[i] >> 8) | (raster[i] << 8)
}

/**
 * geotiff sums the horizontal differences of a big-endian 16-bit page with their bytes swapped. Take that sum apart
 * again and add the differences up the right way.
 * @param raster The interleaved samples as geotiff read them.
 * @param width Page width.
 * @param block Width of a tile, or of the page for strips: the sums start anew at each.
 * @param samples Samples per pixel.
 */
const undoPredictor = (raster: Uint16Array, width: number, block: number, samples: number): void => {
  const swap = (v: number) => ((v & 0xff) << 8) | ((v >> 8) & 0xff)
  for (let row = 0; row < raster.length; row += width * samples) {
    for (let channel = 0; channel < samples; channel++) {
      let wrong = 0
      let right = 0
      for (let x = 0; x < width; x++) {
        const at = row + x * samples + channel
        if (x % block === 0) wrong = right = 0
        const sum = swap(raster[at])
        right = (right + swap((sum - wrong) & 0xffff)) & 0xffff
        wrong = sum
        raster[at] = right
      }
    }
  }
}

/**
 * A tag with one value or one per sample.
 * @param value The tag.
 * @returns Its values.
 */
const values = (value: number | ArrayLike<number>): number[] =>
  typeof value === "number" ? [value] : Array.from(value)
const lowest = (value: number | ArrayLike<number>): number => Math.min(...values(value))
const highest = (value: number | ArrayLike<number>): number => Math.max(...values(value))

/**
 * Whether the page is LZW of the kind written before 1993, bits in the other order: geotiff reads it as endless junk.
 * libtiff tells the two apart by the first two bytes of a strip.
 * @param page An LZW page.
 * @param buffer The whole file.
 * @returns True for the old kind.
 */
const oldStyleLzw = async (page: GeoTIFFImage, buffer: ArrayBuffer): Promise<boolean> => {
  const at = Number(((await tag(page, "StripOffsets")) ?? (await tag(page, "TileOffsets")))?.[0])
  const [first, second] = new Uint8Array(buffer.slice(at, at + 2))
  return first === 0 && (second & 1) === 1
}

/**
 * geotiff 3.0.5 reads a large tag array (strip offsets, a colour map) of a big-endian file as little-endian. Load each
 * one now and turn its numbers around; geotiff keeps them.
 * @param page A page that has not been read from yet.
 * @returns The same page.
 */
const mendArrays = async (page: GeoTIFFImage): Promise<GeoTIFFImage> => {
  if (page.littleEndian) return page
  const { deferredArrays } = page.fileDirectory as unknown as {
    deferredArrays: Map<number, { loadAll: () => Promise<unknown> }>
  }
  for (const array of deferredArrays.values()) {
    const data = await array.loadAll()
    if (!ArrayBuffer.isView(data)) continue
    const size = (data as Uint16Array).BYTES_PER_ELEMENT
    const bytes = new Uint8Array(data.buffer)
    for (let i = 0; size > 1 && i < bytes.length; i += size) bytes.subarray(i, i + size).reverse()
  }
  return page
}

/**
 * The smallest reduced copy of the first page that is still `maxDim` px long, so a preview of a large scan does not
 * decode all of it.
 * @param tiff The file.
 * @param first Its first page.
 * @param maxDim Longest side asked for.
 * @returns That copy, or the first page itself.
 */
const smallestCopy = async (tiff: GeoTIFF, first: GeoTIFFImage, maxDim: number): Promise<GeoTIFFImage> => {
  const shape = first.getWidth() / first.getHeight()
  let best = first
  for (let i = 1; i < MAX_PAGES; i++) {
    let page: GeoTIFFImage
    try {
      page = await mendArrays(await tiff.getImage(i))
    } catch {
      break // no more pages
    }
    const long = Math.max(page.getWidth(), page.getHeight())
    if (long < maxDim || long >= Math.max(best.getWidth(), best.getHeight())) continue
    // Only a reduced-resolution copy (NewSubfileType bit 0) of the same picture: not a second page.
    if (
      (await tag(page, "NewSubfileType")) & 1 &&
      Math.abs(page.getWidth() / page.getHeight() / shape - 1) < 0.02
    ) {
      best = page
    }
  }
  return best
}

/**
 * Decode the first page of a TIFF file.
 * @param file The file.
 * @param maxDim Longest side asked for; 0 asks for the size only.
 * @returns The image, or `null` for one this cannot show in the right colours.
 */
export const decodeTiff: ImageFileDecoder = async (file, maxDim) => {
  // The whole file at once: reading strip by strip through the Blob took seconds for a 36 MB scan.
  const buffer = await file.arrayBuffer()
  const tiff = await fromArrayBuffer(buffer)
  const first = await mendArrays(await tiff.getImage(0))
  const orientation: number = (await tag(first, "Orientation")) ?? 1
  const turned = orientation >= 5
  const width = turned ? first.getHeight() : first.getWidth()
  const height = turned ? first.getWidth() : first.getHeight()
  if (badSize(width, height)) return null
  if (!maxDim) return { width, height }

  const page = await smallestCopy(tiff, first, maxDim)
  const photometric: number = await tag(page, "PhotometricInterpretation")
  const samples = page.getSamplesPerPixel()
  const colors = COLOR_SAMPLES[photometric]
  const bits = page.getBitsPerSample(0)
  const format = page.getSampleFormat(0) ?? 1
  if (!colors || samples < colors || samples > 8 || !readable(bits, format)) return null
  // A small compressed file can claim samples that take gigabytes: the unpacked page keeps the limit of a file.
  if (page.getWidth() * page.getHeight() * samples * Math.ceil(bits / 8) > MAX_FILE_BYTES) return null
  // A strip or tile is unpacked as a whole; its claimed size is not the page's.
  const rows = page.isTiled ? page.getTileHeight() : Math.min(page.getTileHeight(), page.getHeight())
  if (badSize(page.getTileWidth(), rows)) return null
  for (let i = 1; i < samples; i++) {
    if (page.getBitsPerSample(i) !== bits || (page.getSampleFormat(i) ?? 1) !== format) return null
  }
  // geotiff does not find the second sample of a pixel inside a byte.
  if (samples > 1 && bits % 8 && (await tag(page, "PlanarConfiguration")) !== 2) return null
  // YCbCr is only handled as JPEG data: stored plainly its colour samples are subsampled, which geotiff does not undo.
  if (photometric === 6 && (await tag(page, "Compression")) !== 7) return null
  if ((await tag(page, "Compression")) === 5 && (await oldStyleLzw(page, buffer))) return null
  const extra: number | undefined = samples > colors ? (await tag(page, "ExtraSamples"))?.[0] : undefined
  const colorMap = photometric === 3 ? await tag(page, "ColorMap") : undefined
  if (photometric === 3 && !colorMap) return null

  // By number: geotiff files this tag under the name "ICC Profile".
  const iccBytes = await tag(first, 34_675)
  const profile = iccBytes && Uint8Array.from(iccBytes as ArrayLike<number>)
  const min = await tag(page, "SMinSampleValue")
  const max = await tag(page, "SMaxSampleValue")

  const raster = (await page.readRasters({ interleave: true })) as unknown as ArrayLike<number>
  // geotiff unpacks 9 to 15 bits into numbers of this machine's order, then reads them in the file's.
  if (bits > 8 && bits < 16 && !page.littleEndian) swapBytes(raster as unknown as Uint16Array)
  if (bits === 16 && !page.littleEndian && (await tag(page, "Predictor")) === 2) {
    undoPredictor(raster as unknown as Uint16Array, page.getWidth(), page.getTileWidth(), samples)
  }
  const pixels = tiffPixels(raster, page.getWidth(), page.getHeight(), {
    photometric,
    bits,
    samples,
    format,
    // One pair for all colour channels, so the colours stay in balance.
    range: format !== 1 && min !== undefined && max !== undefined ? [lowest(min), highest(max)] : undefined,
    ink: photometric === 5 && profile ? cmykProfile(profile) : undefined,
    alpha: extra === 1 || extra === 2 ? extra : undefined,
    colorMap
  })
  return { width, height, pixels, orientation, icc: profile }
}
