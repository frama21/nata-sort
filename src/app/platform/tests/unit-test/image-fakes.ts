import { stubGlobal } from "@/test/globals"

/** A canvas side effect log for the JPEG encoder: bitmaps made, canvas sizes, turns and the white fill. */
export function stubImaging(options: { context?: boolean; jpeg?: number[] } = {}) {
  const log = {
    bitmaps: [] as { from: [number, number]; to: [number, number] }[],
    canvases: [] as { width: number; height: number; fill?: string; transform?: number[] }[],
    closed: 0
  }
  stubGlobal(
    "ImageData",
    class {
      data: Uint8ClampedArray
      width: number
      height: number
      constructor(data: Uint8ClampedArray, width: number, height: number) {
        this.data = data
        this.width = width
        this.height = height
      }
    }
  )
  stubGlobal("createImageBitmap", async (image: ImageData, resize: ImageBitmapOptions) => {
    log.bitmaps.push({ from: [image.width, image.height], to: [resize.resizeWidth!, resize.resizeHeight!] })
    return { width: resize.resizeWidth, height: resize.resizeHeight, close: () => void log.closed++ }
  })
  stubGlobal(
    "OffscreenCanvas",
    class {
      entry: (typeof log.canvases)[number]
      width: number
      height: number
      constructor(width: number, height: number) {
        this.width = width
        this.height = height
        this.entry = { width, height }
        log.canvases.push(this.entry)
      }
      getContext() {
        if (options.context === false) return null
        const entry = this.entry
        return {
          set fillStyle(color: string) {
            entry.fill = color
          },
          fillRect: () => {},
          setTransform: (...matrix: number[]) => {
            entry.transform = matrix
          },
          drawImage: () => {}
        }
      }
      async convertToBlob() {
        return new Blob([new Uint8Array(options.jpeg ?? [0xff, 0xd8, 0xff, 0xda, 0, 0])], { type: "image/jpeg" })
      }
    }
  )
  return log
}

/** An ICC profile header of the given data colour space, padded to `length`. */
export const profile = (space = "RGB ", length = 32): Uint8Array => {
  const bytes = new Uint8Array(length).fill(5)
  bytes.set(new TextEncoder().encode(space), 16)
  return bytes
}

/**
 * A CMYK profile whose `A2B0` table has two points per ink: paper is white, any full ink is black.
 * @param wide 16 bit (`mft2`) or 8 bit (`mft1`).
 */
export function cmykIcc(wide = true): Uint8Array {
  const top = wide ? 65_535 : 255
  const white = wide ? [0xff00, 0x8000, 0x8000] : [255, 128, 128]
  const black = [0, white[1], white[2]]
  const numbers = [
    ...[0, 1, 2, 3].flatMap(() => (wide ? [0, top] : Array.from({ length: 256 }, (_, i) => i))),
    ...Array.from({ length: 16 }, (_, corner) => (corner ? black : white)).flat(),
    ...[0, 1, 2].flatMap(() => (wide ? [0, top] : Array.from({ length: 256 }, (_, i) => i)))
  ]
  const table = numbers.flatMap(v => (wide ? [v >> 8, v & 255] : [v]))
  const text = (value: string) => [...value].map(c => c.charCodeAt(0))
  const u32 = (v: number) => [v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]
  const start = 144
  const lut = [
    ...text(wide ? "mft2" : "mft1"),
    ...u32(0),
    4,
    3,
    2,
    0,
    ...new Array<number>(36).fill(0),
    ...(wide ? [0, 2, 0, 2] : []),
    ...table
  ]
  const header = new Array<number>(128).fill(0)
  header.splice(16, 8, ...text("CMYKLab "))
  return new Uint8Array([...header, ...u32(1), ...text("A2B0"), ...u32(start), ...u32(lut.length), ...lut])
}

/** One TIFF tag: its number and values (SHORT unless `long`). */
export interface TiffTag {
  tag: number
  values: number[]
  long?: boolean
}

/**
 * A single-strip TIFF with one directory per page.
 * @param pages Each page's strip (bytes as stored) and tags; strip offset and length are added unless the page has
 *   tile offsets of its own.
 * @param big Big-endian ("MM") instead of little-endian.
 */
export function tiffFile(pages: { data: number[]; tags: TiffTag[] }[], big = false): File {
  const bytes: number[] = big ? [0x4d, 0x4d, 0, 42, 0, 0, 0, 0] : [0x49, 0x49, 42, 0, 0, 0, 0, 0]
  const u16 = (v: number) => (big ? [(v >> 8) & 255, v & 255] : [v & 255, (v >> 8) & 255])
  const u32 = (v: number) =>
    big ? [...u16(v >>> 16), ...u16(v & 0xffff)] : [...u16(v & 0xffff), ...u16(v >>> 16)]
  let link = 4
  for (const page of pages) {
    const strip = bytes.length
    bytes.push(...page.data)
    const tiled = page.tags.some(t => t.tag === 324)
    const tags = [
      ...page.tags,
      ...(tiled
        ? []
        : [
            { tag: 273, values: [strip], long: true },
            { tag: 279, values: [page.data.length], long: true }
          ])
    ].sort((a, b) => a.tag - b.tag)
    const entries: number[] = []
    for (const { tag, values, long } of tags) {
      const stored = values.flatMap(long ? u32 : u16)
      let value = stored
      if (stored.length > 4) {
        value = u32(bytes.length)
        bytes.push(...stored)
      }
      entries.push(...u16(tag), ...u16(long ? 4 : 3), ...u32(values.length), ...[...value, 0, 0, 0].slice(0, 4))
    }
    if (bytes.length % 2) bytes.push(0)
    bytes.splice(link, 4, ...u32(bytes.length))
    bytes.push(...u16(tags.length), ...entries)
    link = bytes.length
    bytes.push(0, 0, 0, 0)
  }
  return new File([new Uint8Array(bytes)], "scan.tif")
}
