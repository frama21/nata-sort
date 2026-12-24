// A bounds-checked reader of TIFF/DNG directories (both byte orders, untrusted input) and of how a DNG stores its main
// raw image. Ported from RONA's DNG expander; dng-expand.ts rewrites the files LibRaw cannot decode.
import { MAX_PIXELS } from "./decoded-image"

export const DNG_TAG = {
  newSubfileType: 254,
  width: 256,
  height: 257,
  bitsPerSample: 258,
  compression: 259,
  photometric: 262,
  stripOffsets: 273,
  samplesPerPixel: 277,
  rowsPerStrip: 278,
  stripByteCounts: 279,
  planarConfiguration: 284,
  predictor: 317,
  tileWidth: 322,
  tileLength: 323,
  tileOffsets: 324,
  tileByteCounts: 325,
  subIfds: 330,
  sampleFormat: 339,
  cfaPattern: 33422,
  dngVersion: 50706,
  whiteLevel: 50717,
  rowInterleaveFactor: 50975,
  columnInterleaveFactor: 52547,
  jxlDistance: 52553,
  jxlEffort: 52554,
  jxlDecodeSpeed: 52555
} as const

/** The compressions LibRaw cannot decode: VC-5 (GoPro) and JPEG XL. */
export const DNG_COMPRESSION = { vc5: 9, jpegXl: 52546 } as const

/** Colour filter array and demosaiced (linear) raw images. */
const RAW_PHOTOMETRIC = [32803, 34892]
const MAX_ENTRIES = 1024
const MAX_IFDS = 64
/** Uncompressed raw data above this does not fit in LibRaw's 2 GB heap next to its own image. */
const MAX_RAW_BYTES = 1024 ** 3
const TYPE_BYTES = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8, 4]

export interface TiffIfd {
  entries: Map<number, { type: number; count: number; record: number; at: number }>
  /** Where the offset of this IFD is stored. */
  pointer: number
  next: number
}

export interface TiffFile {
  view: DataView<ArrayBuffer>
  little: boolean
  ifds: TiffIfd[]
}

export interface DngImage {
  width: number
  height: number
  samples: number
  bitsPerSample: number
  float: boolean
  compression: number
  blockWidth: number
  blockHeight: number
  tiled: boolean
  blocks: { offset: number; length: number }[]
  rowInterleave: number
  columnInterleave: number
  cfaPattern: number[]
  whiteLevel?: number
}

const inside = (view: DataView, at: number, length: number): void => {
  if (at + length > view.byteLength) throw new Error("damaged DNG: data lies outside the file")
}

const readIfd = (view: DataView, little: boolean, pointer: number): TiffIfd => {
  const at = view.getUint32(pointer, little)
  inside(view, at, 2)
  const count = view.getUint16(at, little)
  if (count > MAX_ENTRIES) throw new Error("damaged DNG: too many entries")
  inside(view, at + 2, count * 12 + 4)
  const entries: TiffIfd["entries"] = new Map()
  for (let i = 0; i < count; i++) {
    const record = at + 2 + i * 12
    const type = view.getUint16(record + 2, little)
    const n = view.getUint32(record + 4, little)
    const size = (TYPE_BYTES[type] ?? 0) * n
    const values = size > 4 ? view.getUint32(record + 8, little) : record + 8
    inside(view, values, size)
    entries.set(view.getUint16(record, little), { type, count: n, record, at: values })
  }
  return { entries, pointer, next: view.getUint32(at + 2 + count * 12, little) }
}

/**
 * The unsigned integer values of a tag.
 * @param file The parsed file.
 * @param ifd The IFD that holds it.
 * @param tag The tag number.
 * @returns The values, or `undefined` when the tag is absent or of another type.
 */
export const tagValues = (file: TiffFile, ifd: TiffIfd, tag: number): number[] | undefined => {
  const entry = ifd.entries.get(tag)
  if (!entry || ![1, 3, 4, 7, 13].includes(entry.type)) return undefined
  const { view, little } = file
  const size = TYPE_BYTES[entry.type]
  return Array.from({ length: entry.count }, (_, i) => {
    const at = entry.at + i * size
    return size === 1 ? view.getUint8(at) : size === 2 ? view.getUint16(at, little) : view.getUint32(at, little)
  })
}

/**
 * Read the header and every IFD reachable through the chain and SubIFDs, each once.
 * @param buffer The file's bytes.
 * @returns The parsed file.
 * @throws {Error} When it is not a (classic) TIFF or is damaged.
 */
export const parseTiff = (buffer: ArrayBuffer): TiffFile => {
  const view = new DataView(buffer)
  const order = buffer.byteLength >= 8 ? view.getUint16(0) : 0
  const little = order === 0x4949
  if ((!little && order !== 0x4d4d) || view.getUint16(2, little) !== 42) throw new Error("not a TIFF file")
  const file: TiffFile = { view, little, ifds: [] }
  const seen = new Set<number>([0])
  const queue = [4]
  for (let pointer = queue.shift(); pointer !== undefined; pointer = queue.shift()) {
    const at = view.getUint32(pointer, little)
    if (seen.has(at)) continue
    seen.add(at)
    if (file.ifds.length === MAX_IFDS) throw new Error("damaged DNG: too many IFDs")
    const ifd = readIfd(view, little, pointer)
    file.ifds.push(ifd)
    const sub = ifd.entries.get(DNG_TAG.subIfds)
    if (sub && (sub.type === 4 || sub.type === 13))
      for (let i = 0; i < Math.min(sub.count, MAX_IFDS); i++) queue.push(sub.at + i * 4)
    if (ifd.next) queue.push(at + 2 + view.getUint16(at, little) * 12)
  }
  return file
}

/**
 * The main raw image of a DNG: the largest full-resolution CFA or linear image.
 * @param file The parsed file.
 * @returns Its IFD, or `undefined` for a file that is not a DNG or has none.
 */
export const findRawIfd = (file: TiffFile): TiffIfd | undefined => {
  if (!file.ifds[0]?.entries.has(DNG_TAG.dngVersion)) return undefined
  let best: TiffIfd | undefined
  let bestArea = -1
  for (const ifd of file.ifds) {
    const [subfile = 0] = tagValues(file, ifd, DNG_TAG.newSubfileType) ?? []
    const [photometric = 0] = tagValues(file, ifd, DNG_TAG.photometric) ?? []
    const [width = 0] = tagValues(file, ifd, DNG_TAG.width) ?? []
    const [height = 0] = tagValues(file, ifd, DNG_TAG.height) ?? []
    if (subfile === 0 && RAW_PHOTOMETRIC.includes(photometric) && width * height > bestArea) {
      best = ifd
      bestArea = width * height
    }
  }
  return best
}

/**
 * A cheap look (only the IFDs are read) at whether LibRaw needs the file expanded first.
 * @param buffer The file's bytes.
 * @returns True for a DNG whose raw image is JPEG XL or VC-5.
 */
export const needsExpansion = (buffer: ArrayBuffer): boolean => {
  try {
    const file = parseTiff(buffer)
    const ifd = findRawIfd(file)
    const compression = ifd && tagValues(file, ifd, DNG_TAG.compression)?.[0]
    return compression === DNG_COMPRESSION.jpegXl || compression === DNG_COMPRESSION.vc5
  } catch {
    return false
  }
}

/**
 * The raw image's layout, checked for consistency and limits before anything is allocated.
 * @param file The parsed file.
 * @param ifd The raw image's IFD.
 * @returns The layout.
 * @throws {Error} For a layout that is damaged, unsupported or too large.
 */
export const readDngImage = (file: TiffFile, ifd: TiffIfd): DngImage => {
  const all = (tag: number) => tagValues(file, ifd, tag)
  const first = (tag: number, fallback = 0) => all(tag)?.[0] ?? fallback
  const check = (ok: unknown, what: string): void => {
    if (!ok) throw new Error(`unsupported or damaged DNG: bad ${what}`)
  }
  const width = first(DNG_TAG.width)
  const height = first(DNG_TAG.height)
  check(width && height && width * height <= MAX_PIXELS, "image size")
  const samples = first(DNG_TAG.samplesPerPixel, 1)
  check(samples === 1 || samples === 3, "number of samples")
  const format = first(DNG_TAG.sampleFormat, 1)
  check(format === 1 || format === 3, "sample format")
  const float = format === 3
  const bitsPerSample = first(DNG_TAG.bitsPerSample)
  check(
    float ? bitsPerSample === 16 || bitsPerSample === 32 : bitsPerSample >= 1 && bitsPerSample <= 16,
    "bit depth"
  )
  check(samples === 1 || first(DNG_TAG.planarConfiguration, 1) === 1, "planar layout")
  if (width * height * samples * (bitsPerSample > 16 ? 4 : 2) > MAX_RAW_BYTES)
    throw new Error("unsupported DNG: the raw image is too large")

  const tiled = ifd.entries.has(DNG_TAG.tileOffsets)
  const blockWidth = tiled ? first(DNG_TAG.tileWidth) : width
  const blockHeight = tiled ? first(DNG_TAG.tileLength) : Math.min(first(DNG_TAG.rowsPerStrip, height), height)
  check(blockWidth && blockHeight && blockWidth * blockHeight <= MAX_PIXELS, "tile or strip size")
  const offsets = all(tiled ? DNG_TAG.tileOffsets : DNG_TAG.stripOffsets) ?? []
  const lengths = all(tiled ? DNG_TAG.tileByteCounts : DNG_TAG.stripByteCounts) ?? []
  const count = Math.ceil(width / blockWidth) * Math.ceil(height / blockHeight)
  check(offsets.length === count && lengths.length === count, "number of blocks")
  const blocks = offsets.map((offset, i) => ({ offset, length: lengths[i] }))
  check(
    blocks.every(b => b.length && b.offset + b.length <= file.view.byteLength),
    "block position"
  )
  const rowInterleave = first(DNG_TAG.rowInterleaveFactor, 1)
  const columnInterleave = first(DNG_TAG.columnInterleaveFactor, 1)
  check(rowInterleave && rowInterleave <= height && columnInterleave && columnInterleave <= width, "interleave")

  return {
    width,
    height,
    samples,
    bitsPerSample,
    float,
    compression: first(DNG_TAG.compression, 1),
    blockWidth,
    blockHeight,
    tiled,
    blocks,
    rowInterleave,
    columnInterleave,
    cfaPattern: all(DNG_TAG.cfaPattern) ?? [],
    whiteLevel: all(DNG_TAG.whiteLevel)?.[0]
  }
}
