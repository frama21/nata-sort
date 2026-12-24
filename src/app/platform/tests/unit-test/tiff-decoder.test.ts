import { describe, expect, it } from "bun:test"
import { decodeTiff } from "../../tiff-decoder"
import { tiffPixels } from "../../tiff-pixels"
import { cmykIcc, tiffFile, type TiffTag } from "./image-fakes"

/** The tags of a page; `extra` replaces or adds. */
const tags = (
  width: number,
  height: number,
  photometric: number,
  samples: number,
  bits = 8,
  extra: TiffTag[] = []
): TiffTag[] => {
  const base = [
    { tag: 256, values: [width] },
    { tag: 257, values: [height] },
    { tag: 258, values: new Array<number>(samples).fill(bits) },
    { tag: 259, values: [1] },
    { tag: 262, values: [photometric] },
    { tag: 277, values: [samples] },
    { tag: 278, values: [height] }
  ]
  return [...base.filter(t => !extra.some(e => e.tag === t.tag)), ...extra]
}
const rgbaOf = async (data: number[], pageTags: TiffTag[]) =>
  Array.from((await decodeTiff(tiffFile([{ data, tags: pageTags }]), 512))!.pixels!.data)

describe("decodeTiff", () => {
  it("reads grey, both ways round", async () => {
    expect(await rgbaOf([10, 200], tags(2, 1, 1, 1))).toEqual([10, 10, 10, 255, 200, 200, 200, 255])
    expect(await rgbaOf([10, 200], tags(2, 1, 0, 1))).toEqual([245, 245, 245, 255, 55, 55, 55, 255])
  })

  it("keeps the high byte of 16 bit RGB", async () => {
    expect(await rgbaOf([0, 10, 0, 20, 0, 30], tags(1, 1, 2, 3, 16))).toEqual([10, 20, 30, 255])
  })

  it("looks colours up in a palette", async () => {
    const map = new Array<number>(3 * 256).fill(0)
    map[1] = 100 << 8
    map[257] = 110 << 8
    map[513] = 120 << 8
    const extra = [{ tag: 320, values: map }]
    expect(await rgbaOf([1], tags(1, 1, 3, 1, 8, extra))).toEqual([100, 110, 120, 255])
    expect(await decodeTiff(tiffFile([{ data: [1], tags: tags(1, 1, 3, 1) }]), 512)).toBeNull()
  })

  it("mixes CMYK ink into RGB", async () => {
    expect(await rgbaOf([0, 255, 0, 0, 0, 0, 0, 255], tags(2, 1, 5, 4))).toEqual([255, 0, 255, 255, 0, 0, 0, 255])
  })

  it("reads alpha, plain and premultiplied", async () => {
    const alpha = (kind: number) => [{ tag: 338, values: [kind] }]
    expect(await rgbaOf([100, 50, 0, 128], tags(1, 1, 2, 4, 8, alpha(2)))).toEqual([100, 50, 0, 128])
    expect(await rgbaOf([64, 32, 0, 128], tags(1, 1, 2, 4, 8, alpha(1)))).toEqual([128, 64, 0, 128])
    expect(await rgbaOf([0, 0, 0, 0], tags(1, 1, 2, 4, 8, alpha(1)))).toEqual([0, 0, 0, 0])
    // An extra sample that is not alpha is left out.
    expect(await rgbaOf([1, 2, 3, 0], tags(1, 1, 2, 4, 8, alpha(0)))).toEqual([1, 2, 3, 255])
  })

  it("gives the upright size and leaves the turning to the encoder", async () => {
    const file = tiffFile([{ data: [1, 2], tags: tags(2, 1, 1, 1, 8, [{ tag: 274, values: [6] }]) }])
    expect(await decodeTiff(file, 0)).toEqual({ width: 1, height: 2 })
    expect(await decodeTiff(file, 512)).toMatchObject({
      width: 1,
      height: 2,
      orientation: 6,
      pixels: { width: 2 }
    })
  })

  it("decodes the smallest reduced copy that is big enough", async () => {
    const reduced = [{ tag: 254, values: [1], long: true }]
    const page = (side: number, value: number, extra: TiffTag[] = []) => ({
      data: new Array<number>(side * side).fill(value),
      tags: tags(side, side, 1, 1, 8, extra)
    })
    const file = tiffFile([page(8, 1), page(4, 2, reduced), page(2, 3, reduced), page(6, 4)])
    const at = async (maxDim: number) => (await decodeTiff(file, maxDim))!.pixels!
    expect(await at(3)).toMatchObject({ width: 4 })
    expect(await at(2)).toMatchObject({ width: 2 })
    expect(await at(5)).toMatchObject({ width: 8 }) // the 6 px page is another page, not a copy
    expect((await decodeTiff(file, 2))!.width).toBe(8)
  })

  it("reads 1 bit both ways round, and 4 bit grey", async () => {
    const black = [0, 0, 0, 255]
    const white = [255, 255, 255, 255]
    expect(await rgbaOf([0b1000_0000], tags(2, 1, 1, 1, 1))).toEqual([...white, ...black])
    expect(await rgbaOf([0b1000_0000], tags(2, 1, 0, 1, 1))).toEqual([...black, ...white])
    expect(await rgbaOf([0x0f], tags(2, 1, 1, 1, 4))).toEqual([...black, ...white])
  })

  it("clips floating point to 0..1, or to the file's own range", async () => {
    const data = Array.from(new Uint8Array(new Float32Array([-1, 0.5, 2, Number.NaN]).buffer))
    const float = [{ tag: 339, values: [3] }]
    const grey = (rgba: number[]) => rgba.filter((_, i) => i % 4 === 0)
    expect(grey(await rgbaOf(data, tags(4, 1, 1, 1, 32, float)))).toEqual([0, 128, 255, 0])
    const range = [...float, { tag: 340, values: [0] }, { tag: 341, values: [4] }]
    expect(grey(await rgbaOf(data, tags(4, 1, 1, 1, 32, range)))).toEqual([0, 32, 128, 0])
  })

  it("spreads signed integers over the whole type", async () => {
    const signed = [{ tag: 339, values: [2] }]
    expect(await rgbaOf([0x80, 0x7f], tags(2, 1, 1, 1, 8, signed))).toEqual([0, 0, 0, 255, 255, 255, 255, 255])
  })

  it("reads CIELab", async () => {
    expect(await rgbaOf([255, 0, 0, 0, 0, 0], tags(2, 1, 8, 3))).toEqual([255, 255, 255, 255, 0, 0, 0, 255])
  })

  it("takes CMYK through its colour profile", async () => {
    const icc = [{ tag: 34_675, values: Array.from(cmykIcc()) }]
    // Cyan alone: without the profile it would come out cyan, with this one it is black.
    const file = tiffFile([{ data: [0, 0, 0, 0, 255, 0, 0, 0], tags: tags(2, 1, 5, 4, 8, icc) }])
    const image = (await decodeTiff(file, 512))!
    expect(Array.from(image.pixels!.data)).toEqual([255, 255, 255, 255, 0, 0, 0, 255])
    expect(Array.from(image.icc!)).toEqual(Array.from(cmykIcc()))
  })

  it("decodes the fax compressions", async () => {
    // Group 4: a white run of 2 and a black one of 3, the rest of the row and the next row as above.
    const strip = [0b0010_1111, 0b0111_1000]
    const extra = [
      { tag: 259, values: [4] },
      { tag: 278, values: [0xff_ffff], long: true }
    ]
    const rgba = await rgbaOf(strip, tags(8, 2, 0, 1, 1, extra))
    const grey = rgba.filter((_, i) => i % 4 === 0)
    expect(grey.slice(0, 8)).toEqual([255, 255, 0, 0, 0, 255, 255, 255])
    expect(grey.slice(8)).toEqual(grey.slice(0, 8))
    // Modified Huffman in a tile, lowest bit first, and group 3 with its options.
    const tile = [
      { tag: 259, values: [2] },
      { tag: 266, values: [2] },
      { tag: 322, values: [8] },
      { tag: 323, values: [1] },
      { tag: 324, values: [8], long: true },
      { tag: 325, values: [1], long: true }
    ]
    expect((await rgbaOf([0b0001_1001], tags(8, 1, 0, 1, 1, tile)))[0]).toBe(255)
    const g3 = [
      { tag: 259, values: [3] },
      { tag: 292, values: [1], long: true }
    ]
    expect((await rgbaOf([0x00, 0x1c, 0xc0], tags(8, 1, 0, 1, 1, g3)))[0]).toBe(255)
  })

  it("mends what geotiff misreads in a big-endian file: far arrays, 12 bit, the predictor", async () => {
    // A colour map stored after the first 1024 bytes of the file, which geotiff reads later.
    const map = new Array<number>(3 * 256).fill(0)
    map[1] = 100 << 8
    const padding = new Array<number>(2000).fill(1)
    const palette = tiffFile([{ data: padding, tags: tags(2000, 1, 3, 1, 8, [{ tag: 320, values: map }]) }], true)
    expect((await decodeTiff(palette, 4000))!.pixels!.data[0]).toBe(100)

    const grey = async (data: number[], pageTags: TiffTag[]) =>
      Array.from((await decodeTiff(tiffFile([{ data, tags: pageTags }], true), 512))!.pixels!.data).filter(
        (_, i) => i % 4 === 0
      )
    expect(await grey([0x80, 0x0f, 0xff], tags(2, 1, 1, 1, 12))).toEqual([128, 255])
    // 0x80ff, then 0x80ff + 0x0101 = 0x8200.
    const predictor = [{ tag: 317, values: [2] }]
    expect(await grey([0x80, 0xff, 0x01, 0x01], tags(2, 1, 1, 1, 16, predictor))).toEqual([128, 129])
    expect(
      await grey(
        [0x80, 0xff, 0x80, 0xff],
        [
          ...tags(2, 1, 1, 1, 16, predictor),
          { tag: 322, values: [1] },
          { tag: 323, values: [1] },
          { tag: 324, values: [8, 10], long: true },
          { tag: 325, values: [2, 2], long: true }
        ]
      )
    ).toHaveLength(2)
  })

  it("leaves old-style LZW alone", async () => {
    const lzw = tags(1, 1, 1, 1, 8, [{ tag: 259, values: [5] }])
    expect(await decodeTiff(tiffFile([{ data: [0, 1], tags: lzw }]), 512)).toBeNull()
  })

  it("refuses what would come out wrong, and absurd sizes before reading pixels", async () => {
    const refused: TiffTag[][] = [
      tags(1, 1, 10, 3), // ITULab
      tags(1, 1, 2, 1), // fewer samples than RGB needs
      tags(1, 1, 1, 1, 24),
      tags(1, 1, 1, 1, 8, [{ tag: 339, values: [3] }]), // 8 bit floating point
      tags(1, 1, 1, 1, 64, [{ tag: 339, values: [2] }]), // 64 bit signed integers
      tags(1, 1, 2, 3, 4), // several samples in one byte
      tags(1, 1, 2, 3, 8, [{ tag: 258, values: [8, 8, 16] }]),
      tags(1, 1, 1, 1, 8, [
        { tag: 322, values: [60_000] },
        { tag: 323, values: [60_000] },
        { tag: 324, values: [8], long: true },
        { tag: 325, values: [1], long: true }
      ]), // a tile far larger than the page
      tags(1, 1, 6, 3) // YCbCr that is not JPEG data
    ]
    for (const pageTags of refused) {
      expect(await decodeTiff(tiffFile([{ data: [0, 0, 0], tags: pageTags }]), 512)).toBeNull()
    }
    expect(await decodeTiff(tiffFile([{ data: [0], tags: tags(60000, 60000, 1, 1) }]), 512)).toBeNull()
  })

  it("refuses samples that would take gigabytes although the pixel count is allowed", async () => {
    // 196 megapixels of eight 16-bit samples: 3 GB. Within the size limit, so only its size is given.
    const file = tiffFile([{ data: [0], tags: tags(14000, 14000, 2, 8, 16) }])
    expect(await decodeTiff(file, 0)).toEqual({ width: 14000, height: 14000 })
    expect(await decodeTiff(file, 512)).toBeNull() // null, not a throw from the reader: refused from the header
  })
})

describe("tiffPixels", () => {
  it("turns YCbCr into RGB", () => {
    const { data } = tiffPixels([81, 90, 240], 1, 1, { photometric: 6, bits: 8, samples: 3 })
    expect(Array.from(data)).toEqual([238, 14, 14, 255])
  })
})
