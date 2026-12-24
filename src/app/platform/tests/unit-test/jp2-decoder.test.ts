import { beforeAll, describe, expect, it, mock } from "bun:test"
import { profile } from "./image-fakes"
import type { Jp2Image, Jp2Info } from "../../engines/jp2/nata-jp2.mjs"

/** What the fake engine says and decodes, and the reductions it was asked for. */
let info: Partial<Jp2Info> = {}
let decoded: Partial<Jp2Image> = {}
const reductions: number[] = []

type Decode = typeof import("../../jp2-decoder").decodeJp2
let decodeJp2: Decode

beforeAll(async () => {
  mock.module("../../engines/jp2/nata-jp2.mjs", () => ({
    default: async () => ({
      info: () => info,
      decode: (_bytes: Uint8Array, { reduce }: { reduce: number }) => {
        reductions.push(reduce)
        return decoded
      }
    })
  }))
  ;({ decodeJp2 } = await import("../../jp2-decoder"))
})

const file = new File([new Uint8Array([1])], "a.jp2")

/** The first RGBA pixel of a one-pixel image with these samples. */
const first = async (samples: number[], layout: Partial<Jp2Image>) => {
  info = { width: 1, height: 1, resolutions: 1 }
  const bits = layout.bitsPerSample ?? 8
  decoded = {
    width: 1,
    height: 1,
    components: samples.length,
    bitsPerSample: bits,
    hasAlpha: false,
    iccProfile: null,
    colorSpace: "srgb",
    data: bits > 8 ? new Uint16Array(samples) : new Uint8Array(samples),
    ...layout
  }
  const image = await decodeJp2(file, 4096)
  return image && Array.from(image.pixels!.data)
}

describe("decodeJp2", () => {
  it("spreads grey and RGB into RGBA, with their alpha", async () => {
    expect(await first([9], { colorSpace: "grey" })).toEqual([9, 9, 9, 255])
    expect(await first([9, 7], { colorSpace: "grey", hasAlpha: true })).toEqual([9, 9, 9, 7])
    expect(await first([1, 2, 3], {})).toEqual([1, 2, 3, 255])
    expect(await first([1, 2, 3, 4], { hasAlpha: true })).toEqual([1, 2, 3, 4])
  })

  it("scales deeper samples to 8 bit and inverts the inks of CMYK", async () => {
    expect(await first([4095], { colorSpace: "grey", bitsPerSample: 12 })).toEqual([255, 255, 255, 255])
    expect(await first([255, 0, 0, 0], { colorSpace: "cmyk" })).toEqual([0, 255, 255, 255])
    expect(await first([0, 0, 0, 255], { colorSpace: "cmyk" })).toEqual([0, 0, 0, 255])
  })

  it("refuses layouts that would come out in wrong colours", async () => {
    expect(await first([1, 2, 3], { colorSpace: "unknown" })).toBeNull()
    expect(await first([1, 2], {})).toBeNull()
  })

  it("keeps an RGB or grey profile and drops one of inks", async () => {
    const icc = async (space: string) => {
      await first([1, 2, 3], { iccProfile: profile(space) })
      return (await decodeJp2(file, 4096))?.icc
    }
    expect(await icc("RGB ")).toEqual(profile())
    expect(await icc("GRAY")).toEqual(profile("GRAY"))
    expect(await icc("CMYK")).toBeUndefined()
  })

  it("decodes at the smallest level that is still big enough", async () => {
    info = { width: 4096, height: 3072, resolutions: 6 }
    decoded = { width: 1, height: 1, components: 3, colorSpace: "unknown" }
    reductions.length = 0
    await decodeJp2(file, 1000)
    info.resolutions = 1
    await decodeJp2(file, 1000)
    expect(reductions).toEqual([2, 0])
  })

  it("reads the size without decoding, and refuses a huge picture", async () => {
    reductions.length = 0
    info = { width: 7, height: 5, resolutions: 1 }
    expect(await decodeJp2(file, 0)).toEqual({ width: 7, height: 5 })
    info = { width: 100_000, height: 100_000, resolutions: 1 }
    expect(await decodeJp2(file, 512)).toBeNull()
    expect(reductions).toEqual([])
  })
})
