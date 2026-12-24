import { afterEach, describe, expect, it, spyOn } from "bun:test"
import { browserDecoder } from "../../decoder"
import * as images from "../../image-decoder"
import * as raws from "../../raw-decoder"
import * as infos from "../../video-info"
import * as players from "../../video-player"
import * as videos from "../../video-thumbnail"

const file = (name: string) => new File([new Uint8Array([1])], name)
const spies: { mockRestore(): void }[] = []
const spy = <T extends object, K extends keyof T>(module: T, name: K, answer: unknown) => {
  const made = spyOn(module, name as never).mockImplementation((async () => answer) as never)
  spies.push(made)
  return made
}

afterEach(() => {
  for (const made of spies.splice(0)) made.mockRestore()
})

describe("browserDecoder", () => {
  it("sends HEIC, TIFF and JPEG 2000 to the image decoder", async () => {
    const thumb = spy(images, "imageThumbnail", "thumb")
    const preview = spy(images, "decodeImage", { url: "full", sharp: true })
    const size = spy(images, "imageDimensions", { width: 4, height: 3 })
    expect(await browserDecoder.rawThumbnail(file("a.HEIC"))).toBe("thumb")
    expect(await browserDecoder.decodeRaw(file("a.tif"), { full: true })).toEqual({ url: "full", sharp: true })
    expect(await browserDecoder.rawDimensions(file("a.jp2"))).toEqual({ width: 4, height: 3 })
    expect(thumb.mock.calls[0] as unknown[]).toEqual([expect.any(File), "heic"])
    expect(preview.mock.calls[0] as unknown[]).toEqual([expect.any(File), "tiff", { full: true }])
    expect(size.mock.calls[0] as unknown[]).toEqual([expect.any(File), "jp2"])
  })

  it("sends everything else to the RAW decoder", async () => {
    spy(raws, "decodeRawThumbnail", "thumb")
    spy(raws, "decodeRawImage", null)
    spy(raws, "getRawDimensions", { width: 2, height: 1 })
    expect(await browserDecoder.rawThumbnail(file("a.nef"))).toBe("thumb")
    expect(await browserDecoder.decodeRaw(file("a.nef"))).toBeNull()
    expect(await browserDecoder.rawDimensions(file("unknown.bin"))).toEqual({ width: 2, height: 1 })
  })

  it("plays and reads videos with the app's engine", () => {
    expect([browserDecoder.videoInfo, browserDecoder.openVideo]).toEqual([
      infos.videoInfo,
      players.createVideoPlayer
    ])
  })

  it("takes a video's frame as its thumbnail and never scans a video as a RAW", async () => {
    spy(videos, "videoThumbnail", "frame")
    const raw = spy(raws, "decodeRawImage", null)
    expect(await browserDecoder.rawThumbnail(file("a.mp4"))).toBe("frame")
    expect(await browserDecoder.decodeRaw(file("a.mp4"))).toBeNull()
    expect(await browserDecoder.rawDimensions(file("a.mp4"))).toBeNull()
    expect(raw).not.toHaveBeenCalled()
  })
})
