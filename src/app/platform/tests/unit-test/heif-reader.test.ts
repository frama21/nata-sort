import { describe, expect, it } from "bun:test"
import { boxes, boxHeader, Cursor } from "../../heif-boxes"
import { place } from "../../heif-geometry"
import { readHeif } from "../../heif-reader"
import {
  box,
  clap,
  full,
  gridFile,
  heif,
  hevcItem,
  HVCC,
  icc,
  imir,
  irot,
  ispe,
  nclx,
  text,
  u16,
  u32
} from "./heif-fakes"

describe("readHeif", () => {
  it("reads one HEVC picture with its colour and turns", async () => {
    const file = heif({
      primary: 1,
      items: [hevcItem(1, 640, 480, [irot(1), imir(1), clap(600, 400, -4, 2), icc(1, 2), nclx(12, 13, 6, true)])]
    })
    const { primary, thumbnail } = (await readHeif(file))!
    expect(thumbnail).toBeUndefined()
    expect(primary).toMatchObject({ codec: "hvc1", width: 640, height: 480, columns: 1, tileWidth: 640 })
    expect(primary.transforms).toEqual([
      { kind: "rotate", quarters: 1 },
      { kind: "mirror", horizontal: true },
      { kind: "crop", width: 600, height: 400, x: -4, y: 2 }
    ])
    expect(Array.from(primary.icc!)).toEqual([1, 2])
    expect(primary.nclx).toEqual({ primaries: 12, transfer: 13, matrix: 6, fullRange: true })
    expect(Array.from(primary.samples[0].config)).toEqual(HVCC)
    expect(Array.from(await primary.samples[0].data())).toEqual([1, 1])
  })

  it("reads a grid, its thumbnail, and takes the tiles' colour when the grid has none", async () => {
    const thumb = hevcItem(2, 320, 240)
    const file = gridFile(2, 1, 512, 1000, 500, [], [thumb], [{ type: "thmb", from: 2, to: [1] }])
    const { primary, thumbnail } = (await readHeif(file))!
    expect(primary).toMatchObject({ width: 1000, height: 500, columns: 2, tileWidth: 512, tileHeight: 512 })
    expect(Array.from(await primary.samples[1].data())).toEqual([11, 11])
    expect(thumbnail).toMatchObject({ width: 320, height: 240 })
  })

  it("follows an identity item to the picture it turns", async () => {
    const file = heif({
      primary: 2,
      items: [hevcItem(1, 8, 6, [irot(1)]), { id: 2, type: "iden", properties: [irot(2)] }],
      references: [{ type: "dimg", from: 2, to: [1] }]
    })
    expect((await readHeif(file))!.primary.transforms.map(t => t.kind)).toEqual(["rotate", "rotate"])
  })

  it("leaves another codec's samples to the browser, and drops a broken thumbnail", async () => {
    const file = heif({
      primary: 1,
      items: [{ id: 1, type: "av01", properties: [ispe(8, 6)] }],
      references: [{ type: "thmb", from: 9, to: [1] }]
    })
    const found = (await readHeif(file))!
    expect(found.primary).toMatchObject({ codec: "av01", samples: [] })
    expect(found.thumbnail).toBeUndefined()
  })

  it("is null for what is not a picture or is damaged", async () => {
    const loop = heif({
      primary: 1,
      items: [
        { id: 1, type: "iden" },
        { id: 2, type: "iden" }
      ],
      references: [{ type: "dimg", from: 1, to: [2] }]
    })
    const short = gridFile(2, 2, 512, 1000, 1000)
    const tooMany = heif({
      primary: 1,
      items: [{ id: 1, type: "grid", properties: [ispe(8, 8)], data: [0, 0, 255, 255, 0, 8, 0, 8] }]
    })
    const meta = (...parts: number[][]) => new File([new Uint8Array(full("meta", 0, 0, ...parts))], "a")
    const broken = [
      new File(["not a picture at all"], "a"),
      new File([], "a"),
      new File([new Uint8Array(box("free", [0]))], "a"),
      new File([new Uint8Array([...u32(900), ...text("meta"), 0, 0, 0, 0])], "a"),
      new File([new Uint8Array([...u32(2), ...text("meta")])], "a"),
      meta(),
      loop,
      tooMany,
      new File([(await short.arrayBuffer()).slice(0, 200)], "a")
    ]
    for (const file of broken) expect(await readHeif(file)).toBeNull()
  })

  it("refuses an item that points outside the file, and absurd counts", async () => {
    const good = new Uint8Array(await heif({ primary: 1, items: [hevcItem(1, 8, 6)] }).arrayBuffer())
    const find = (type: string) => {
      const name = text(type)
      return good.findIndex((_, i) => name.every((c, k) => good[i + k] === c))
    }
    const changed = async (at: number, ...bytes: number[]) => {
      const copy = good.slice()
      copy.set(bytes, at)
      return readHeif(new File([copy], "a"))
    }
    // The extent's length: the last four bytes of the item location box.
    const length = find("iref") - 8
    const picture = (await changed(length, ...u32(100_000)))!.primary
    await expect(picture.samples[0].data()).rejects.toThrow("past the end")
    expect(await changed(find("iloc") + 10, ...u16(60_000))).toBeNull()
    expect(await changed(find("ipma") + 8, ...u32(60_000))).toBeNull()
    expect(await changed(find("iloc") + 8, 0x33)).toBeNull() // three byte offsets
  })
})

describe("boxes", () => {
  it("reads large sizes, the rest of the content, and refuses impossible ones", () => {
    const large = new Uint8Array([...u32(1), ...text("abcd"), ...u32(0), ...u32(18), 7, 8])
    expect(boxes(large)).toMatchObject([{ type: "abcd" }])
    expect(Array.from(boxes(large)[0].body)).toEqual([7, 8])
    expect(Array.from(boxes(new Uint8Array([...u32(0), ...text("abcd"), 5]))[0].body)).toEqual([5])
    expect(() => boxHeader(new Cursor(new Uint8Array([...u32(4), ...text("abcd")])))).toThrow()
    expect(() => boxes(new Uint8Array([...u32(90), ...text("abcd")]))).toThrow()
  })
})

describe("place", () => {
  /** Where the coded pixel at (x, y) ends up. */
  const at = ({ matrix: [a, b, c, d, e, f] }: ReturnType<typeof place>, x: number, y: number) => [
    a * x + c * y + e,
    b * x + d * y + f
  ]

  it("turns counterclockwise and mirrors", () => {
    const turned = place(4, 2, [{ kind: "rotate", quarters: 1 }])
    expect([turned.width, turned.height]).toEqual([2, 4])
    expect(at(turned, 4, 0)).toEqual([0, 0]) // the top right corner goes to the top left
    expect(at(place(4, 2, [{ kind: "rotate", quarters: 3 }]), 0, 2)).toEqual([0, 0])
    expect(at(place(4, 2, [{ kind: "mirror", horizontal: true }]), 4, 0)).toEqual([0, 0])
    expect(at(place(4, 2, [{ kind: "mirror", horizontal: false }]), 0, 2)).toEqual([0, 0])
  })

  it("crops around the centre, never outside the picture", () => {
    const crop = place(10, 8, [{ kind: "crop", width: 6, height: 4, x: 1, y: -1 }])
    expect([crop.width, crop.height]).toEqual([6, 4])
    expect(at(crop, 3, 1)).toEqual([0, 0])
    const wide = place(4, 4, [{ kind: "crop", width: 9, height: 9, x: 0, y: 0 }])
    expect([wide.width, wide.height]).toEqual([4, 4])
  })
})
