import { afterAll, afterEach, beforeAll, describe, expect, it, mock } from "bun:test"
import { stubGlobal, unstubAllGlobals } from "@/test/globals"
import type { DecodedImage } from "../../decoded-image"
import type { HeifPicture } from "../../heif-reader"
import { gridFile, heif, hevcItem, icc, irot, ispe } from "./heif-fakes"

/** What the fake device makes of a picture, by its width, and the widths asked of it. */
let device: (picture: HeifPicture) => unknown = () => null
const asked: number[] = []
let decodeHeic: typeof import("../../heic-decoder").decodeHeic

beforeAll(async () => {
  mock.module("../../heif-hevc", () => ({
    UNSUPPORTED: "unsupported",
    decodeHevc: async (picture: HeifPicture) => {
      asked.push(picture.width)
      return device(picture)
    }
  }))
  ;({ decodeHeic } = await import("../../heic-decoder"))
})
afterEach(() => {
  unstubAllGlobals()
  asked.length = 0
})
afterAll(() => mock.restore())

const pixels = ({ width }: HeifPicture) => ({ width })
const decode = async (file: File, maxDim: number) => (await decodeHeic(file, maxDim)) as DecodedImage
/** A browser that reads no HEIC itself. */
const noNative = () => stubGlobal("createImageBitmap", async () => Promise.reject(new Error("no")))

const thumbed = (width: number, height: number, profile: number[][] = []) =>
  gridFile(
    2,
    1,
    512,
    1000,
    500,
    [icc(5)],
    [hevcItem(2, width, height, profile)],
    [{ type: "thmb", from: 2, to: [1] }]
  )

describe("decodeHeic", () => {
  it("reads the upright size without any decoder", async () => {
    const turned = heif({ primary: 1, items: [hevcItem(1, 640, 480, [irot(1)])] })
    expect(await decodeHeic(turned, 0)).toEqual({ width: 480, height: 640 })
  })

  it("is null for a damaged file and for an absurd size", async () => {
    expect(await decodeHeic(new File(["nothing"], "a.heic"), 512)).toBeNull()
    expect(await decodeHeic(heif({ primary: 1, items: [hevcItem(1, 100_000, 100_000)] }), 0)).toBeNull()
  })

  it("decodes the picture with its colour profile", async () => {
    noNative()
    device = pixels
    const image = await decode(gridFile(2, 1, 512, 1000, 500, [icc(5)]), 2048)
    expect(image).toMatchObject({ width: 1000, height: 500, pixels: { width: 1000 } })
    expect(Array.from(image.icc!)).toEqual([5])
  })

  it("answers a small request with the stored thumbnail", async () => {
    noNative()
    device = pixels
    const own = await decode(thumbed(320, 160, [icc(9)]), 512)
    expect(own).toMatchObject({ width: 1000, pixels: { width: 320 } })
    expect(Array.from(own.icc!)).toEqual([9])
    expect(Array.from((await decode(thumbed(320, 160), 512)).icc!)).toEqual([5])
    expect((await decode(thumbed(320, 160), 2048)).pixels!.width).toBe(1000)
  })

  it("decodes the picture when the thumbnail will not do", async () => {
    noNative()
    device = pixels
    for (const file of [thumbed(160, 80), thumbed(320, 320), thumbed(100_000, 50_000)]) {
      expect((await decode(file, 512)).pixels!.width).toBe(1000)
    }
    for (const answer of [null, "unsupported"]) {
      device = picture => (picture.width === 320 ? answer : pixels(picture))
      expect((await decode(thumbed(320, 160), 512)).pixels!.width).toBe(1000)
    }
  })

  it("says unsupported without an HEVC decoder, and null when the data is damaged", async () => {
    noNative()
    device = () => "unsupported"
    expect(await decodeHeic(gridFile(2, 1, 512, 1000, 500), 512)).toBe("unsupported")
    device = () => null
    expect(await decodeHeic(gridFile(2, 1, 512, 1000, 500), 512)).toBeNull()
  })

  it("lets the browser show what it reads itself", async () => {
    let closed = 0
    let context: object | null = {
      drawImage: () => {},
      getImageData: (_x: number, _y: number, width: number, height: number) => ({ width, height })
    }
    stubGlobal("createImageBitmap", async () => ({ width: 1024, height: 768, close: () => void closed++ }))
    stubGlobal(
      "OffscreenCanvas",
      class {
        getContext = () => context
      }
    )
    const av1 = heif({ primary: 1, items: [{ id: 1, type: "av01", properties: [ispe(1024, 768)] }] })
    expect((await decode(av1, 512)).pixels).toMatchObject({ width: 512, height: 384 })
    expect(asked).toEqual([])
    context = null
    expect(await decodeHeic(av1, 512)).toBe("unsupported")
    expect(closed).toBe(2)
  })
})
