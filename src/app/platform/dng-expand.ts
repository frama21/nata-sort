// Turns a DNG whose image data LibRaw cannot decode (JPEG XL, VC-5 of GoPro .gpr) into an uncompressed one it reads.
// Every byte of the original stays where it was; the samples and a new raw IFD are added after it. Ported from RONA.
import { DNG_COMPRESSION, DNG_TAG, findRawIfd, needsExpansion, parseTiff, readDngImage } from "./dng-tiff"
import type { DngImage, TiffFile, TiffIfd } from "./dng-tiff"

/** The decoded samples of one tile or strip. */
export interface DngBlock {
  data: Uint8Array | Uint16Array | Float32Array
  width: number
  height: number
}

export type DngBlockDecoder = (bytes: Uint8Array, width: number, height: number) => DngBlock

/** Loads the decoder for an image's compression. */
export type DngDecoderLoader = (image: DngImage) => Promise<DngBlockDecoder>

const loadVc5 = async (image: DngImage): Promise<DngBlockDecoder> => {
  const pattern = image.cfaPattern.join("")
  if (image.samples !== 1 || image.float || (pattern !== "0112" && pattern !== "1201"))
    throw new Error("unsupported DNG: VC-5 needs an RGGB or GBRG filter")
  const vc5 = await (await import("./engines/vc5/nata-vc5.mjs")).default()
  const bitsPerSample = (image.whiteLevel ?? 16383) > 4095 ? 14 : 12
  const cfa = pattern === "0112" ? "rggb" : "gbrg"
  return (bytes, width, height) => vc5.decode(bytes, { cfa, bitsPerSample, maxPixels: width * height })
}

const loadJxl = async (image: DngImage): Promise<DngBlockDecoder> => {
  const jxl = await (await import("./engines/jxl/nata-jxl.mjs")).default()
  return (bytes, width, height) => {
    const maxPixels = width * height
    const info = jxl.info(bytes, maxPixels)
    if (info.channels !== image.samples || info.floatSamples !== image.float)
      throw new Error("damaged DNG: the JPEG XL data does not match the image's tags")
    // Stored orientation and native values: LibRaw applies the DNG tags.
    return jxl.decode(bytes, {
      format: !image.float ? "u16" : image.bitsPerSample > 16 ? "f32" : "f16",
      channels: image.samples === 1 ? 1 : 3,
      applyOrientation: false,
      maxPixels
    })
  }
}

const loadDecoder: DngDecoderLoader = image =>
  image.compression === DNG_COMPRESSION.vc5 ? loadVc5(image) : loadJxl(image)

// Copies one tile or strip into the image, dropping what lies past the right and bottom edges.
const placeBlock = (target: Uint16Array | Float32Array, image: DngImage, index: number, block: DngBlock): void => {
  const { width, height, samples, blockWidth, blockHeight } = image
  const across = Math.ceil(width / blockWidth)
  const x = (index % across) * blockWidth
  const y = Math.floor(index / across) * blockHeight
  const columns = Math.min(blockWidth, width - x)
  const rows = Math.min(blockHeight, height - y)
  if (
    (block.width !== blockWidth && block.width !== columns) ||
    (block.height !== blockHeight && block.height !== rows) ||
    block.data.length !== block.width * block.height * samples
  )
    throw new Error("damaged DNG: a decoded tile has the wrong size")
  for (let row = 0; row < rows; row++) {
    const from = row * block.width * samples
    target.set(block.data.subarray(from, from + columns * samples), ((y + row) * width + x) * samples)
  }
}

// DNG may store every nth line as a field of its own: for each stored line, the line it has in the image.
const fieldOrder = (size: number, factor: number): number[] => {
  const order: number[] = []
  for (let field = 0; field < factor; field++) for (let i = field; i < size; i += factor) order.push(i)
  return order
}

const deinterleave = (
  stored: Uint16Array | Float32Array,
  target: Uint16Array | Float32Array,
  image: DngImage
): void => {
  const { width, height, samples } = image
  const columns = fieldOrder(width, image.columnInterleave)
  fieldOrder(height, image.rowInterleave).forEach((toRow, row) => {
    const from = row * width * samples
    const to = toRow * width * samples
    columns.forEach((toColumn, column) => {
      for (let c = 0; c < samples; c++) target[to + toColumn * samples + c] = stored[from + column * samples + c]
    })
  })
}

// Tags that describe compressed storage; the expanded raw IFD drops them.
const STORAGE_TAGS: number[] = [
  DNG_TAG.stripOffsets,
  DNG_TAG.rowsPerStrip,
  DNG_TAG.stripByteCounts,
  DNG_TAG.predictor,
  DNG_TAG.tileWidth,
  DNG_TAG.tileLength,
  DNG_TAG.tileOffsets,
  DNG_TAG.tileByteCounts,
  DNG_TAG.rowInterleaveFactor,
  DNG_TAG.columnInterleaveFactor,
  DNG_TAG.jxlDistance,
  DNG_TAG.jxlEffort,
  DNG_TAG.jxlDecodeSpeed
]

/**
 * Allocates the output and writes everything but the samples. Every byte of the original stays where it was, so no
 * other offset changes; only the pointer to the raw IFD is moved to the new one.
 * @param file The parsed original.
 * @param ifd The raw image's IFD.
 * @param image Its layout.
 * @returns The output and the place for the samples, to be filled in the machine's (little-endian) order.
 */
const buildExpanded = (
  file: TiffFile,
  ifd: TiffIfd,
  image: DngImage
): { buffer: ArrayBuffer; pixels: Uint16Array | Float32Array } => {
  const { width, height, samples, float, bitsPerSample } = image
  const { little, view } = file
  const bits = bitsPerSample > 16 ? 32 : 16
  const length = width * height * samples
  const bytes = length * (bits / 8)
  const start = Math.ceil(view.byteLength / 4) * 4

  const tags: [tag: number, type: 3 | 4, values: number[]][] = [
    [DNG_TAG.bitsPerSample, 3, Array<number>(samples).fill(bits)],
    [DNG_TAG.compression, 3, [1]],
    [DNG_TAG.stripOffsets, 4, [start]],
    [DNG_TAG.rowsPerStrip, 4, [height]],
    [DNG_TAG.stripByteCounts, 4, [bytes]]
  ]
  // Without the tag, the white level follows the bit depth, which changes here.
  if (!float && image.whiteLevel === undefined && bitsPerSample !== bits)
    tags.push([DNG_TAG.whiteLevel, 4, Array<number>(samples).fill(2 ** bitsPerSample - 1)])

  const replaced = new Set([...STORAGE_TAGS, ...tags.map(t => t[0])])
  const kept = [...ifd.entries].filter(([tag]) => !replaced.has(tag))
  const count = kept.length + tags.length
  const ifdAt = start + bytes
  let extra = ifdAt + 2 + count * 12 + 4
  const size = tags.reduce((sum, [, type, values]) => {
    const n = values.length * (type === 3 ? 2 : 4)
    return n > 4 ? sum + n : sum
  }, extra)

  const buffer = new ArrayBuffer(size)
  const out = new Uint8Array(buffer)
  const original = new Uint8Array(view.buffer)
  out.set(original)
  const write = new DataView(buffer)

  const records = [
    ...kept.map(([tag, entry]) => ({
      tag,
      put: (at: number) => out.set(original.subarray(entry.record, entry.record + 12), at)
    })),
    ...tags.map(([tag, type, values]) => ({
      tag,
      put: (at: number) => {
        const step = type === 3 ? 2 : 4
        write.setUint16(at, tag, little)
        write.setUint16(at + 2, type, little)
        write.setUint32(at + 4, values.length, little)
        let to = at + 8
        if (values.length * step > 4) {
          write.setUint32(to, extra, little)
          to = extra
          extra += values.length * step
        }
        for (const v of values) {
          if (step === 2) write.setUint16(to, v, little)
          else write.setUint32(to, v, little)
          to += step
        }
      }
    }))
  ].sort((a, b) => a.tag - b.tag)

  write.setUint16(ifdAt, count, little)
  records.forEach((r, i) => r.put(ifdAt + 2 + i * 12))
  write.setUint32(ifdAt + 2 + count * 12, ifd.next, little)
  write.setUint32(ifd.pointer, ifdAt, little)

  const pixels = bits === 32 ? new Float32Array(buffer, start, length) : new Uint16Array(buffer, start, length)
  return { buffer, pixels }
}

/**
 * Expand a DNG's raw image.
 * @param buffer The DNG file's bytes.
 * @param load Gets the block decoder; NATA's engines by default.
 * @returns The same DNG with uncompressed image data, or the input itself when it needs no expanding.
 * @throws {Error} For a file that is damaged or does not decode.
 */
export const expandDng = async (
  buffer: ArrayBuffer,
  load: DngDecoderLoader = loadDecoder
): Promise<ArrayBuffer> => {
  if (!needsExpansion(buffer)) return buffer
  const file = parseTiff(buffer)
  const ifd = findRawIfd(file)!
  const image = readDngImage(file, ifd)
  const decode = await load(image)
  const { buffer: out, pixels } = buildExpanded(file, ifd, image)
  const interleaved = image.rowInterleave > 1 || image.columnInterleave > 1
  const stored = interleaved ? new (pixels.constructor as Uint16ArrayConstructor)(pixels.length) : pixels
  for (const [index, { offset, length }] of image.blocks.entries()) {
    // Strips end with the image; tiles are padded to their full size.
    const height = image.tiled
      ? image.blockHeight
      : Math.min(image.blockHeight, image.height - index * image.blockHeight)
    placeBlock(stored, image, index, decode(new Uint8Array(buffer, offset, length), image.blockWidth, height))
  }
  if (interleaved) deinterleave(stored, pixels, image)
  if (!file.little) {
    const raw = new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength)
    const step = pixels.BYTES_PER_ELEMENT
    for (let i = 0; i < raw.length; i += step) raw.subarray(i, i + step).reverse()
  }
  return out
}
