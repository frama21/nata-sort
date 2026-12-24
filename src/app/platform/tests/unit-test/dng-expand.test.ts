/** The DNG expander on synthetic files, with a decoder that reads each block as raw samples. */
import { beforeAll, describe, expect, it, mock, vi } from "bun:test"
import { buildDng, u16Bytes, type BuilderOptions } from "./dng-builder"
import { needsExpansion, parseTiff, tagValues } from "../../dng-tiff"
import type { DngDecoderLoader } from "../../dng-expand"

const jxl = {
  info: { channels: 1, floatSamples: false },
  decode: vi.fn(
    (
      _bytes: Uint8Array,
      o: { format: string; channels: number; applyOrientation: boolean; maxPixels: number }
    ) => ({
      data: o.format === "f32" ? new Float32Array([0.5, 1]) : new Uint16Array([7, 8]),
      width: 2,
      height: 1
    })
  )
}
mock.module("../../engines/jxl/nata-jxl.mjs", () => ({
  default: async () => ({ info: () => jxl.info, decode: jxl.decode })
}))
const vc5 = vi.fn((_bytes: Uint8Array, _options: object) => ({
  data: new Uint16Array([1, 2, 3, 4]),
  width: 2,
  height: 2
}))
mock.module("../../engines/vc5/nata-vc5.mjs", () => ({
  default: async () => ({ decode: vc5 })
}))
let expandDng: typeof import("../../dng-expand").expandDng
beforeAll(async () => {
  ;({ expandDng } = await import("../../dng-expand"))
})

/** Reads a block's bytes as its samples (16-bit, or one byte each when the block is that short). */
const raw: DngDecoderLoader = async image => (bytes, width, height) => {
  const n = width * height * image.samples
  const data = bytes.length === n ? bytes.slice() : new Uint16Array(bytes.slice().buffer)
  return { data, width, height }
}

/** Expands a synthetic file and reads the result back: the raw IFD's tags and its samples. */
async function expand(o: BuilderOptions, load = raw) {
  const input = buildDng(o)
  const output = await expandDng(input, load)
  const file = parseTiff(output)
  const ifd = file.ifds.find(i => (tagValues(file, i, 259) ?? [])[0] === 1)!
  const get = (tag: number) => tagValues(file, ifd, tag)
  const [at] = get(273)!
  const view = new DataView(output, at, get(279)![0])
  const samples = Array.from({ length: view.byteLength / 2 }, (_, i) => view.getUint16(i * 2, file.little))
  return { input, output, file, ifd, get, samples }
}

const ramp = (n: number, from = 1) => Array.from({ length: n }, (_, i) => from + i)

describe.each([true, false])("expandDng (little-endian: %s)", little => {
  it("joins strips into one uncompressed strip and leaves the other bytes alone", async () => {
    const o: BuilderOptions = {
      little,
      width: 4,
      height: 3,
      rowsPerStrip: 2,
      blocks: [u16Bytes(ramp(8)), u16Bytes(ramp(4, 9))],
      extra: [
        [274, 3, [6]],
        [50717, 3, [4095]]
      ]
    }
    const { input, output, get, samples } = await expand(o)
    expect(samples).toEqual(ramp(12))
    expect([get(259), get(258), get(278), get(274), get(50717)]).toEqual([[1], [16], [3], [6], [4095]])
    // Only the pointer to the replaced IFD differs.
    const before = new Uint8Array(input)
    const after = new Uint8Array(output, 0, input.byteLength)
    expect(after.subarray(8)).toEqual(before.subarray(8))
    expect(after.subarray(0, 4)).toEqual(before.subarray(0, 4))
  })

  it("places tiles, cutting the partial ones at the edges, in a SubIFD with three samples", async () => {
    // A 3x3 image in 2x2 tiles; the value of a sample tells its row, column and channel.
    const tile = (x: number, y: number) =>
      u16Bytes([y, y + 1].flatMap(r => [x, x + 1].flatMap(c => [r * 100 + c * 10, r * 100 + c * 10 + 1, 5])))
    const o: BuilderOptions = {
      little,
      width: 3,
      height: 3,
      spp: 3,
      sub: true,
      tile: [2, 2],
      blocks: [tile(0, 0), tile(2, 0), tile(0, 2), tile(2, 2)]
    }
    const { get, samples, file } = await expand(o)
    expect(samples).toEqual(
      [0, 1, 2].flatMap(r => [0, 1, 2].flatMap(c => [r * 100 + c * 10, r * 100 + c * 10 + 1, 5]))
    )
    expect(get(258)).toEqual([16, 16, 16])
    expect([get(322), get(324)]).toEqual([undefined, undefined])
    expect(file.ifds).toHaveLength(2)
  })

  it("widens 8-bit samples and states the white level they had by default", async () => {
    const { get, samples } = await expand({
      little,
      width: 2,
      height: 2,
      bps: 8,
      blocks: [new Uint8Array([0, 1, 254, 255])]
    })
    expect(samples).toEqual([0, 1, 254, 255])
    expect([get(258), get(50717)]).toEqual([[16], [255]])
  })

  it("puts interleaved rows and columns back", async () => {
    // Stored as the fields of a 5x3 image: rows 0 2 4 then 1 3, columns 0 2 then 1.
    const stored = [0, 2, 4, 1, 3].flatMap(r => [0, 2, 1].map(c => r * 10 + c))
    const { samples, get } = await expand({
      little,
      width: 3,
      height: 5,
      blocks: [u16Bytes(stored)],
      extra: [
        [50975, 3, [2]],
        [52547, 3, [2]]
      ]
    })
    expect(samples).toEqual([0, 1, 2, 3, 4].flatMap(r => [0, 1, 2].map(c => r * 10 + c)))
    expect([get(50975), get(52547)]).toEqual([undefined, undefined])
  })
})

describe("the JPEG XL decoder", () => {
  const two = { width: 2, height: 1, blocks: [new Uint8Array(4)] }

  it("asks for stored-orientation samples in their native range", async () => {
    jxl.info = { channels: 1, floatSamples: false }
    const out = await expandDng(buildDng(two))
    expect(out.byteLength).toBeGreaterThan(0)
    expect(jxl.decode.mock.lastCall![1]).toEqual({
      format: "u16",
      channels: 1,
      applyOrientation: false,
      maxPixels: 2
    })
  })

  it.each([
    [16, "f16"],
    [32, "f32"]
  ])("keeps %i-bit floats as floats", async (bps, format) => {
    jxl.info = { channels: 1, floatSamples: true }
    const out = await expandDng(buildDng({ ...two, bps, extra: [[339, 3, [3]]] }))
    const file = parseTiff(out)
    expect(tagValues(file, file.ifds[0], 339)).toEqual([3])
    expect(tagValues(file, file.ifds[0], 258)).toEqual([bps])
    expect(tagValues(file, file.ifds[0], 50717)).toBeUndefined()
    expect(jxl.decode.mock.lastCall![1].format).toBe(format)
  })

  it.each([[{ channels: 3, floatSamples: false }], [{ channels: 1, floatSamples: true }]])(
    "rejects a codestream that does not match the tags: %j",
    async info => {
      jxl.info = info
      await expect(expandDng(buildDng(two))).rejects.toThrow("does not match")
    }
  )
})

describe("the VC-5 decoder", () => {
  const gpr = (pattern: number[], extra: [number, number, number[]][] = []): BuilderOptions => ({
    width: 2,
    height: 2,
    compression: 9,
    tile: [2, 2],
    blocks: [new Uint8Array(4)],
    extra: [[33422, 1, pattern], ...extra]
  })

  it.each([
    [[0, 1, 1, 2], 16383, "rggb", 14],
    [[1, 2, 0, 1], 4095, "gbrg", 12]
  ])("takes the pattern %j and white level %i from the tags", async (pattern, white, cfa, bitsPerSample) => {
    await expandDng(buildDng(gpr(pattern, [[50717, 3, [white]]])))
    expect(vc5.mock.lastCall![1]).toEqual({ cfa, bitsPerSample, maxPixels: 4 })
  })

  it("takes 14 bits when the file states no white level", async () => {
    await expandDng(buildDng(gpr([0, 1, 1, 2])))
    expect(vc5.mock.lastCall![1]).toMatchObject({ bitsPerSample: 14 })
  })

  it("rejects what it cannot produce", async () => {
    await expect(expandDng(buildDng(gpr([2, 1, 1, 0])))).rejects.toThrow("filter")
    await expect(expandDng(buildDng({ ...gpr([0, 1, 1, 2]), spp: 3 }))).rejects.toThrow("filter")
  })
})

describe("needsExpansion", () => {
  const base = { width: 2, height: 1, blocks: [new Uint8Array(4)] }

  it("says yes for JPEG XL and VC-5 raw images, wherever they are", () => {
    expect(needsExpansion(buildDng(base))).toBe(true)
    expect(needsExpansion(buildDng({ ...base, compression: 9, sub: true, little: false }))).toBe(true)
  })

  it.each([
    ["an uncompressed DNG", buildDng({ ...base, compression: 1 })],
    ["a plain TIFF", buildDng({ ...base, plain: true })],
    ["a preview only", buildDng({ ...base, photometric: 6 })],
    ["not a TIFF", new TextEncoder().encode("FUJIFILMCCD-RAW 0201").buffer],
    ["nothing", new ArrayBuffer(0)]
  ])("says no for %s", (_name, buffer) => {
    expect(needsExpansion(buffer as ArrayBuffer)).toBe(false)
  })

  it("expandDng returns such a file as it is", async () => {
    const buffer = buildDng({ ...base, compression: 1 })
    expect(await expandDng(buffer, raw)).toBe(buffer)
  })
})

describe("damaged or hostile files", () => {
  const base: BuilderOptions = { width: 4, height: 2, blocks: [u16Bytes(ramp(8))] }
  const reject = (o: Partial<BuilderOptions>, message: string) =>
    expect(expandDng(buildDng({ ...base, ...o }), raw)).rejects.toThrow(message)

  it("rejects sizes, sample formats and layouts that make no sense", async () => {
    await reject({ width: 0 }, "size")
    await reject({ width: 100_000, height: 100_000 }, "size")
    await reject({ spp: 2 }, "samples")
    await reject({ bps: 24 }, "bit depth")
    await reject({ extra: [[339, 3, [2]]] }, "sample format")
    await reject({ spp: 3, extra: [[284, 3, [2]]] }, "planar")
    await reject({ tile: [0, 2] }, "tile")
    await reject({ tile: [100_000, 100_000] }, "tile")
    await reject({ tile: [2, 2] }, "block")
    await reject({ rowsPerStrip: 1 }, "block")
    await reject({ extra: [[50975, 3, [3]]] }, "interleave")
    await reject({ blocks: [new Uint8Array(0)] }, "block")
  })

  it("rejects an output over the size limit", async () => {
    await reject({ width: 14_000, height: 14_000, spp: 3 }, "too large")
  })

  it("rejects blocks that leave the file", async () => {
    await reject({ extra: [[279, 4, [1 << 20]]] }, "block")
  })

  it("rejects decoded blocks of the wrong size", async () => {
    const short: DngDecoderLoader = async () => () => ({ data: new Uint16Array(1), width: 1, height: 1 })
    await expect(expandDng(buildDng(base), short)).rejects.toThrow("decoded")
    const lying: DngDecoderLoader = async () => () => ({ data: new Uint16Array(1), width: 4, height: 2 })
    await expect(expandDng(buildDng(base), lying)).rejects.toThrow("decoded")
  })

  it("rejects truncated files and other TIFF versions", () => {
    const whole = buildDng(base)
    expect(() => parseTiff(whole.slice(0, whole.byteLength - 20))).toThrow("outside the file")
    const big = whole.slice(0)
    new DataView(big).setUint16(2, 43, true)
    expect(() => parseTiff(big)).toThrow("not a TIFF")
    new DataView(big).setUint16(2, 7, true)
    expect(() => parseTiff(big)).toThrow("not a TIFF")
    expect(() => parseTiff(new ArrayBuffer(4))).toThrow("not a TIFF")
  })

  it("reads an IFD chain that loops once, and limits its length and size", () => {
    const loop = new DataView(new ArrayBuffer(14))
    loop.setUint16(0, 0x4949)
    loop.setUint16(2, 42, true)
    loop.setUint32(4, 8, true)
    loop.setUint32(10, 8, true)
    expect(parseTiff(loop.buffer as ArrayBuffer).ifds).toHaveLength(1)
    const chain = new DataView(new ArrayBuffer(8 + 80 * 6))
    chain.setUint16(0, 0x4949)
    chain.setUint16(2, 42, true)
    chain.setUint32(4, 8, true)
    for (let i = 0; i < 79; i++) chain.setUint32(8 + i * 6 + 2, 8 + (i + 1) * 6, true)
    expect(() => parseTiff(chain.buffer as ArrayBuffer)).toThrow("too many")
    loop.setUint16(8, 5000, true)
    expect(() => parseTiff(loop.buffer as ArrayBuffer)).toThrow("entries")
  })
})
