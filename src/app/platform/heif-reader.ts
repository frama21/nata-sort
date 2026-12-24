// NATA's own HEIF reader (ISO/IEC 23008-12): where a file's primary picture and its thumbnail are, how they are
// built from tiles, coded and turned. It decodes nothing, so sizes are known on every device.
import { boxes, boxHeader, Cursor, MAX_ENTRIES, type Box } from "./heif-boxes"

/** The box that lists the items holds no picture data; a larger one is damaged. */
const MAX_META_BYTES = 16 * 1024 * 1024
/** Above any camera: a 200 megapixel picture in 512 px tiles has 800. */
const MAX_TILES = 1024

/** How a picture is turned on the way to the screen, in the order the file says. */
export type HeifTransform =
  | { kind: "rotate"; quarters: number }
  | { kind: "mirror"; horizontal: boolean }
  | { kind: "crop"; width: number; height: number; x: number; y: number }

/** The colour description by number (ITU-T H.273). */
export interface HeifNclx {
  primaries: number
  transfer: number
  matrix: number
  fullRange: boolean
}

/** One coded picture. */
export interface HeifSample {
  /** The decoder configuration record of an HEVC picture. */
  config: Uint8Array
  /** Its bytes, read from the file when asked for. */
  data: () => Promise<Uint8Array<ArrayBuffer>>
}

/** A picture: one coded image, or a grid of them. */
export interface HeifPicture {
  /** `hvc1` for HEVC; anything else is left to the browser. */
  codec: string
  /** Size before the transforms. */
  width: number
  height: number
  columns: number
  tileWidth: number
  tileHeight: number
  /** Row by row; empty when the codec is not HEVC. */
  samples: HeifSample[]
  transforms: HeifTransform[]
  icc?: Uint8Array
  nclx?: HeifNclx
}

export interface HeifFile {
  primary: HeifPicture
  /** The smaller copy the camera stored. */
  thumbnail?: HeifPicture
}

interface Location {
  inMeta: boolean
  extents: [offset: number, length: number][]
}

/** What the `meta` box says about the items. */
interface Meta {
  types: Map<number, string>
  primary: number
  locations: Map<number, Location>
  references: { type: string; from: number; to: number[] }[]
  properties: Map<number, Box[]>
  idat?: Uint8Array
}

/**
 * The `meta` box of a file, found by stepping over the boxes before it without reading them.
 * @param file The file.
 * @returns Its content, or `null`.
 */
const metaBox = async (file: Blob): Promise<Uint8Array | null> => {
  let at = 0
  for (let i = 0; i < MAX_ENTRIES && at + 8 <= file.size; i++) {
    const head = new Uint8Array(await file.slice(at, at + 16).arrayBuffer())
    const { type, header, size } = boxHeader(new Cursor(head))
    const length = size || file.size - at
    if (type === "meta") {
      if (length > MAX_META_BYTES || at + length > file.size) return null
      return new Uint8Array(await file.slice(at + header, at + length).arrayBuffer())
    }
    at += length
  }
  return null
}

/**
 * The item information box.
 * @param body Its content.
 * @returns The type of every item.
 */
const itemTypes = (body: Uint8Array): Map<number, string> => {
  const cursor = new Cursor(body)
  cursor.at = cursor.full().version ? 8 : 6 // after the entry count
  const types = new Map<number, string>()
  for (const { type, body: entry } of boxes(cursor.rest())) {
    if (type !== "infe") continue
    const info = new Cursor(entry)
    const { version } = info.full()
    if (version < 2) continue
    const id = info.uint(version === 2 ? 2 : 4)
    info.at += 2 // protection
    types.set(id, info.text())
  }
  return types
}

/**
 * The item location box.
 * @param body Its content.
 * @returns Where every item's bytes are.
 */
const locations = (body: Uint8Array): Map<number, Location> => {
  const cursor = new Cursor(body)
  const { version } = cursor.full()
  const sizes = cursor.uint(2)
  const [offsetSize, lengthSize, baseSize, indexSize] = [12, 8, 4, 0].map(shift => (sizes >> shift) & 15)
  const count = cursor.uint(version < 2 ? 2 : 4)
  if (count > MAX_ENTRIES) throw new RangeError("too many items")
  const found = new Map<number, Location>()
  for (let i = 0; i < count; i++) {
    const id = cursor.uint(version < 2 ? 2 : 4)
    const method = version ? cursor.uint(2) & 15 : 0
    cursor.at += 2 // data reference: this file
    const base = cursor.uint(baseSize)
    const extents: Location["extents"] = []
    const parts = cursor.uint(2)
    for (let e = 0; e < parts; e++) {
      if (version) cursor.uint(indexSize)
      extents.push([base + cursor.uint(offsetSize), cursor.uint(lengthSize)])
    }
    // Method 2, data inside other items, is not used for pictures.
    if (method < 2) found.set(id, { inMeta: method === 1, extents })
  }
  return found
}

/**
 * The item reference box.
 * @param body Its content.
 * @returns Which items are built from, or describe, which.
 */
const references = (body: Uint8Array): Meta["references"] => {
  const cursor = new Cursor(body)
  const size = cursor.full().version ? 4 : 2
  return boxes(cursor.rest()).map(({ type, body: entry }) => {
    const reference = new Cursor(entry)
    const from = reference.uint(size)
    const count = reference.uint(2)
    if (count > MAX_ENTRIES) throw new RangeError("too many references")
    return { type, from, to: Array.from({ length: count }, () => reference.uint(size)) }
  })
}

/**
 * The item properties box.
 * @param body Its content.
 * @returns The property boxes of every item, in the order they apply.
 */
const itemProperties = (body: Uint8Array): Map<number, Box[]> => {
  const parts = boxes(body)
  const all = boxes(parts.find(box => box.type === "ipco")?.body ?? new Uint8Array())
  const found = new Map<number, Box[]>()
  for (const { type, body: table } of parts) {
    if (type !== "ipma") continue
    const cursor = new Cursor(table)
    const { version, flags } = cursor.full()
    const count = cursor.uint(4)
    if (count > MAX_ENTRIES) throw new RangeError("too many items")
    const size = flags & 1 ? 2 : 1
    for (let i = 0; i < count; i++) {
      const id = cursor.uint(version ? 4 : 2)
      const owned = Array.from(
        { length: cursor.uint(1) },
        () => all[(cursor.uint(size) & (size === 2 ? 0x7fff : 0x7f)) - 1]
      )
      found.set(id, [...(found.get(id) ?? []), ...owned.filter(Boolean)])
    }
  }
  return found
}

/**
 * The boxes inside `meta`.
 * @param body Its content.
 * @returns What they say.
 */
const readMeta = (body: Uint8Array): Meta => {
  const parts = new Map(boxes(new Cursor(body.subarray(4)).rest()).map(box => [box.type, box.body]))
  const pitm = new Cursor(parts.get("pitm")!)
  const primary = pitm.uint(pitm.full().version ? 4 : 2)
  const iref = parts.get("iref")
  return {
    types: itemTypes(parts.get("iinf")!),
    primary,
    locations: locations(parts.get("iloc")!),
    references: iref ? references(iref) : [],
    properties: itemProperties(parts.get("iprp")!),
    idat: parts.get("idat")
  }
}

/**
 * An item's bytes, put together from its extents.
 * @param file The file.
 * @param meta Its items.
 * @param id The item.
 * @returns The bytes.
 */
const itemData = async (file: Blob, meta: Meta, id: number): Promise<Uint8Array<ArrayBuffer>> => {
  const { inMeta, extents } = meta.locations.get(id)!
  const size = inMeta ? meta.idat!.length : file.size
  const total = extents.reduce((sum, [, length]) => sum + length, 0)
  if (total > size || extents.some(([offset, length]) => offset + length > size)) {
    throw new RangeError("item past the end")
  }
  const out = new Uint8Array(total)
  let at = 0
  for (const [offset, length] of extents) {
    const part = inMeta
      ? meta.idat!.subarray(offset, offset + length)
      : new Uint8Array(await file.slice(offset, offset + length).arrayBuffer())
    out.set(part, at)
    at += length
  }
  return out
}

/**
 * The transforms among an item's properties.
 * @param properties The item's property boxes.
 * @returns The transforms, in their order.
 */
const transforms = (properties: Box[]): HeifTransform[] =>
  properties.flatMap(({ type, body }): HeifTransform[] => {
    const cursor = new Cursor(body)
    if (type === "irot") return [{ kind: "rotate", quarters: cursor.uint(1) & 3 }]
    if (type === "imir") return [{ kind: "mirror", horizontal: (cursor.uint(1) & 1) === 1 }]
    if (type !== "clap") return []
    const fraction = (value: number) => value / cursor.uint(4)
    const width = Math.round(fraction(cursor.uint(4)))
    const height = Math.round(fraction(cursor.uint(4)))
    const x = fraction(cursor.int())
    const y = fraction(cursor.int())
    return [{ kind: "crop", width, height, x, y }]
  })

/**
 * The colour of an item: an ICC profile, a description by numbers, or both.
 * @param properties The item's property boxes.
 * @returns What it says.
 */
const colour = (properties: Box[]): { icc?: Uint8Array; nclx?: HeifNclx } => {
  const found: { icc?: Uint8Array; nclx?: HeifNclx } = {}
  for (const { type, body } of properties) {
    if (type !== "colr") continue
    const cursor = new Cursor(body)
    const kind = cursor.text()
    if (kind === "prof" || kind === "rICC") found.icc = cursor.rest()
    if (kind === "nclx") {
      const [primaries, transfer, matrix] = [cursor.uint(2), cursor.uint(2), cursor.uint(2)]
      found.nclx = { primaries, transfer, matrix, fullRange: cursor.uint(1) >= 128 }
    }
  }
  return found
}

/**
 * The size an item declares.
 * @param properties The item's property boxes.
 * @returns Width and height before any transform.
 */
const size = (properties: Box[]): { width: number; height: number } => {
  const cursor = new Cursor(properties.find(box => box.type === "ispe")!.body)
  cursor.full()
  return { width: cursor.uint(4), height: cursor.uint(4) }
}

/**
 * One item as a picture.
 * @param file The file.
 * @param meta Its items.
 * @param id The item: a coded image, a grid, or an `iden` item that turns another.
 * @returns The picture.
 */
const picture = async (file: Blob, meta: Meta, id: number): Promise<HeifPicture> => {
  const type = meta.types.get(id)!
  const properties = meta.properties.get(id) ?? []
  const inputs = meta.references.find(r => r.type === "dimg" && r.from === id)?.to ?? []
  if (type === "iden") {
    if (meta.types.get(inputs[0]) === "iden") throw new RangeError("derivation chain")
    const source = await picture(file, meta, inputs[0])
    return { ...source, transforms: [...source.transforms, ...transforms(properties)] }
  }
  let layout = { columns: 1, ids: [id], ...size(properties) }
  if (type === "grid") {
    const grid = new Cursor(await itemData(file, meta, id))
    grid.at = 1 // version
    const wide = grid.uint(1) & 1 ? 4 : 2
    const rows = grid.uint(1) + 1
    const columns = grid.uint(1) + 1
    if (rows * columns > MAX_TILES || inputs.length < rows * columns) throw new RangeError("bad grid")
    layout = { columns, ids: inputs.slice(0, rows * columns), width: grid.uint(wide), height: grid.uint(wide) }
  }
  const { columns, ids, width, height } = layout
  const tile = meta.properties.get(ids[0]) ?? []
  const codec = meta.types.get(ids[0])!
  const tileSize = size(tile)
  const samples =
    codec === "hvc1"
      ? ids.map(item => ({
          config: meta.properties.get(item)!.find(box => box.type === "hvcC")!.body,
          data: () => itemData(file, meta, item)
        }))
      : []
  return {
    codec,
    width,
    height,
    columns,
    tileWidth: tileSize.width,
    tileHeight: tileSize.height,
    samples,
    transforms: transforms(properties),
    ...colour(tile),
    ...colour(properties)
  }
}

/**
 * Read the structure of a HEIF file.
 * @param file The file.
 * @returns Its primary picture and thumbnail (depth and gain maps are other items and are left alone), or `null`
 * for a file that is not a picture or is damaged.
 */
export const readHeif = async (file: Blob): Promise<HeifFile | null> => {
  try {
    const body = await metaBox(file)
    if (!body) return null
    const meta = readMeta(body)
    const primary = await picture(file, meta, meta.primary)
    const thumb = meta.references.find(r => r.type === "thmb" && r.to.includes(meta.primary))
    // A broken thumbnail does not take the picture with it.
    const thumbnail = thumb && (await picture(file, meta, thumb.from).catch(() => undefined))
    return { primary, thumbnail }
  } catch {
    return null
  }
}
