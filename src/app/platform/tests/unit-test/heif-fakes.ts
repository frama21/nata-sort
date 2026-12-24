// Builds HEIF files byte by byte: just the boxes NATA's reader looks at.
export const u8 = (v: number) => [v & 255]
export const u16 = (v: number) => [(v >> 8) & 255, v & 255]
export const u32 = (v: number) => [...u16(v >>> 16), ...u16(v & 0xffff)]
export const text = (value: string) => [...value].map(c => c.charCodeAt(0))
export const box = (type: string, ...parts: number[][]) => {
  const body = parts.flat()
  return [...u32(body.length + 8), ...text(type), ...body]
}
export const full = (type: string, version: number, flags: number, ...parts: number[][]) =>
  box(type, [version, 0, 0, flags], ...parts)

export const ispe = (width: number, height: number) => full("ispe", 0, 0, u32(width), u32(height))
/** Main profile, level 3.1, one constraint byte. */
export const HVCC = [1, 1, 0x60, 0, 0, 0, 0x90, 0, 0, 0, 0, 0, 93, 0xf0]
export const hvcc = () => box("hvcC", HVCC)
export const irot = (quarters: number) => box("irot", u8(quarters))
export const imir = (axis: number) => box("imir", u8(axis))
export const clap = (width: number, height: number, x = 0, y = 0) =>
  box("clap", ...[width, 1, height, 1, x, 1, y, 1].map(u32))
export const icc = (...bytes: number[]) => box("colr", text("prof"), bytes)
export const nclx = (primaries: number, transfer: number, matrix: number, fullRange: boolean) =>
  box("colr", text("nclx"), u16(primaries), u16(transfer), u16(matrix), u8(fullRange ? 0x80 : 0))

export interface FakeItem {
  id: number
  type: string
  properties?: number[][]
  data?: number[]
  /** Keep the data inside the `meta` box (`idat`). */
  inMeta?: boolean
}

export interface FakeHeif {
  primary: number
  items: FakeItem[]
  references?: { type: string; from: number; to: number[] }[]
}

/**
 * A HEIF file: `ftyp`, the items' data, then `meta`.
 * @param spec Its items.
 */
export const heif = ({ primary, items, references = [] }: FakeHeif): File => {
  const ftyp = box("ftyp", text("heic"), u32(0))
  const mdat: number[] = []
  const idat: number[] = []
  const places = items.map(({ id, data = [], inMeta }) => {
    const target = inMeta ? idat : mdat
    const offset = (inMeta ? 0 : ftyp.length + 8) + target.length
    target.push(...data)
    return [...u16(id), ...u16(inMeta ? 1 : 0), ...u16(0), ...u16(1), ...u32(offset), ...u32(data.length)]
  })
  const properties = items.flatMap(item => item.properties ?? [])
  let next = 1
  const associations = items.map(({ id, properties: own = [] }) => [
    ...u16(id),
    own.length,
    ...own.map(() => next++)
  ])
  const meta = full(
    "meta",
    0,
    0,
    full("pitm", 0, 0, u16(primary)),
    full(
      "iinf",
      0,
      0,
      u16(items.length),
      ...items.map(item => full("infe", 2, 0, u16(item.id), u16(0), text(item.type), [0]))
    ),
    full("iloc", 1, 0, [0x44, 0x00], u16(items.length), ...places),
    full("iref", 0, 0, ...references.map(r => box(r.type, u16(r.from), u16(r.to.length), ...r.to.map(u16)))),
    box("iprp", box("ipco", ...properties), full("ipma", 0, 0, u32(items.length), ...associations)),
    box("idat", idat)
  )
  return new File([new Uint8Array([...ftyp, ...box("mdat", mdat), ...meta])], "a.heic")
}

/** One HEVC picture of the given size. */
export const hevcItem = (id: number, width: number, height: number, extra: number[][] = []): FakeItem => ({
  id,
  type: "hvc1",
  properties: [hvcc(), ispe(width, height), ...extra],
  data: [id, id]
})

/** A grid of `rows` x `columns` tiles (items 10, 11, ...) as item 1, with a picture of `width` x `height`. */
export const gridFile = (
  columns: number,
  rows: number,
  tile: number,
  width: number,
  height: number,
  extra: number[][] = [],
  more: FakeItem[] = [],
  references: NonNullable<FakeHeif["references"]> = []
): File => {
  const tiles = Array.from({ length: columns * rows }, (_, i) => hevcItem(10 + i, tile, tile))
  return heif({
    primary: 1,
    items: [
      {
        id: 1,
        type: "grid",
        properties: [ispe(width, height), ...extra],
        data: [0, 0, rows - 1, columns - 1, ...u16(width), ...u16(height)],
        inMeta: true
      },
      ...tiles,
      ...more
    ],
    references: [{ type: "dimg", from: 1, to: tiles.map(t => t.id) }, ...references]
  })
}
