import { afterEach, describe, expect, it } from "bun:test"
import { unstubAllGlobals } from "@/test/globals"
import { encodeJpeg } from "../../jpeg-encoder"
import { withIccProfile } from "../../jpeg-icc"
import { profile, stubImaging } from "./image-fakes"

afterEach(unstubAllGlobals)

const pixels = (width: number, height: number) => ({
  data: new Uint8ClampedArray(width * height * 4),
  width,
  height
})

describe("encodeJpeg", () => {
  it("scales to the longest side, turns upright and fills behind transparency with white", async () => {
    const log = stubImaging()
    const blob = await encodeJpeg({ width: 40, height: 80, pixels: pixels(80, 40), orientation: 6 }, 20)
    expect(blob!.type).toBe("image/jpeg")
    expect(log.bitmaps).toEqual([{ from: [80, 40], to: [20, 10] }])
    expect(log.canvases[0]).toMatchObject({ width: 10, height: 20, fill: "white" })
    expect(log.canvases[0].transform).toBeDefined()
    expect(log.closed).toBe(1)
  })

  it("never enlarges, and puts the colour profile in", async () => {
    const log = stubImaging()
    const blob = await encodeJpeg({ width: 2, height: 1, pixels: pixels(2, 1), icc: profile() }, 512)
    expect(log.bitmaps[0].to).toEqual([2, 1])
    expect(new TextDecoder().decode(await blob!.arrayBuffer())).toContain("ICC_PROFILE")
  })

  it("is null without pixels or without a 2D context", async () => {
    const log = stubImaging({ context: false })
    expect(await encodeJpeg({ width: 1, height: 1 }, 512)).toBeNull()
    expect(await encodeJpeg({ width: 1, height: 1, pixels: pixels(1, 1) }, 512)).toBeNull()
    expect(log.closed).toBe(1)
  })
})

describe("withIccProfile", () => {
  const segment = (marker: number, text: string) => [
    0xff,
    marker,
    0,
    text.length + 2,
    ...new TextEncoder().encode(text)
  ]
  const jfif = segment(0xe0, "JFIF")
  const scan = [0xff, 0xda, 0, 2, 7, 0xff, 0xd9]
  const jpeg = new Uint8Array([
    0xff,
    0xd8,
    ...jfif,
    ...segment(0xe2, "ICC_PROFILE\0\x01\x01old"),
    ...segment(0xdb, "q"),
    ...scan
  ])

  it("replaces the profile and keeps JFIF first and the scan untouched", () => {
    const out = Array.from(withIccProfile(jpeg, profile("RGB ", 20)))
    expect(out.slice(0, 2 + jfif.length)).toEqual([0xff, 0xd8, ...jfif])
    expect(out.slice(2 + jfif.length, 2 + jfif.length + 4)).toEqual([0xff, 0xe2, 0, 36])
    expect(out.slice(-scan.length)).toEqual(scan)
    expect(new TextDecoder().decode(new Uint8Array(out))).not.toContain("old")
  })

  it("splits a big profile over several segments", () => {
    const out = withIccProfile(new Uint8Array([0xff, 0xd8, ...scan]), profile("RGB ", 70_000))
    const second = 2 + 2 + 2 + 14 + 65_519
    expect(Array.from(out.subarray(second, second + 2))).toEqual([0xff, 0xe2])
    expect(Array.from(out.subarray(second + 16, second + 18))).toEqual([2, 2])
  })

  it("leaves out a profile that is not RGB", () => {
    expect(withIccProfile(jpeg, profile("GRAY"))).toBe(jpeg)
  })
})
