/** Builds small synthetic DNG files for the tests of the DNG expander. */

/** A tag as the builder takes it: id, TIFF type (1 byte, 3 short, 4 long, 5 rational) and values. */
export type BuilderTag = [tag: number, type: number, values: number[]]

export interface BuilderOptions {
  little?: boolean
  width: number
  height: number
  /** The compressed blocks, in order; the builder writes their offsets and byte counts. */
  blocks: Uint8Array[]
  /** Tile size; strips when absent. */
  tile?: [width: number, height: number]
  rowsPerStrip?: number
  compression?: number
  spp?: number
  bps?: number
  photometric?: number
  extra?: BuilderTag[]
  /** Put the raw image in a SubIFD of a preview IFD0. */
  sub?: boolean
  /** No DNGVersion tag: a plain TIFF. */
  plain?: boolean
}

const SIZE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 13: 4 }

/**
 * Writes the file.
 * @param o - What the raw image looks like.
 * @returns The file's bytes.
 */
export function buildDng(o: BuilderOptions): ArrayBuffer {
  const little = o.little ?? true
  const spp = o.spp ?? 1
  const out = new DataView(new ArrayBuffer(1 << 16))
  const bytes = new Uint8Array(out.buffer)
  let end = 8
  const put = (at: number, type: number, v: number) => {
    if (SIZE[type] === 1) out.setUint8(at, v)
    else if (type === 3) out.setUint16(at, v, little)
    else out.setUint32(at, v, little)
  }
  const ifd = (tags: BuilderTag[]): number => {
    const at = end
    const sorted = [...tags].sort((a, b) => a[0] - b[0])
    out.setUint16(at, sorted.length, little)
    end = at + 2 + sorted.length * 12 + 4
    sorted.forEach(([tag, type, values], i) => {
      const record = at + 2 + i * 12
      out.setUint16(record, tag, little)
      out.setUint16(record + 2, type, little)
      out.setUint32(record + 4, values.length, little)
      let to = record + 8
      if (values.length * SIZE[type] > 4) {
        out.setUint32(to, end, little)
        to = end
        end += values.length * SIZE[type] + (values.length % 2)
      }
      values.forEach((v, n) => put(to + n * SIZE[type], type, v))
    })
    end += end % 2
    return at
  }
  const offsets = o.blocks.map(block => {
    const at = end
    bytes.set(block, at)
    end += block.length + (block.length % 2)
    return at
  })
  const counts = o.blocks.map(b => b.length)
  const layout: BuilderTag[] = o.tile
    ? [
        [322, 4, [o.tile[0]]],
        [323, 4, [o.tile[1]]],
        [324, 4, offsets],
        [325, 4, counts]
      ]
    : [
        [273, 4, offsets],
        [278, 4, [o.rowsPerStrip ?? o.height]],
        [279, 4, counts]
      ]
  const version: BuilderTag[] = o.plain ? [] : [[50706, 1, [1, 7, 0, 0]]]
  const raw: BuilderTag[] = [
    [254, 4, [0]],
    [256, 4, [o.width]],
    [257, 4, [o.height]],
    [258, 3, Array<number>(spp).fill(o.bps ?? 16)],
    [259, 3, [o.compression ?? 52546]],
    [262, 3, [o.photometric ?? (spp === 1 ? 32803 : 34892)]],
    [277, 3, [spp]],
    ...layout,
    ...(o.extra ?? [])
  ]
  let first: number
  if (o.sub) {
    const child = ifd(raw)
    first = ifd([[254, 4, [1]], [330, 4, [child]], ...version])
  } else first = ifd([...raw, ...version])
  bytes.set(little ? [0x49, 0x49] : [0x4d, 0x4d], 0)
  out.setUint16(2, 42, little)
  out.setUint32(4, first, little)
  return out.buffer.slice(0, end) as ArrayBuffer
}

/**
 * The bytes of 16-bit samples, little-endian, as the fake decoder of the tests reads them.
 * @param values - The samples.
 * @returns The bytes.
 */
export const u16Bytes = (values: number[]): Uint8Array => new Uint8Array(Uint16Array.from(values).buffer)
