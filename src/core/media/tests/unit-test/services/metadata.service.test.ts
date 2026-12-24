import "@/test/node-env"
import { afterEach, beforeAll, beforeEach, describe, expect, it, mock, vi } from "bun:test"
import type { DecoderPort, VideoFacts } from "../../../../ports"
import { configureCore, resetCore } from "../../../../ports"

let exifResult: unknown
let exifLoad: ReturnType<typeof vi.fn>

type Service = typeof import("../../../services/metadata.service")
let service: Service

beforeAll(async () => {
  mock.module("exifreader", () => ({ default: { load: (...args: unknown[]) => exifLoad(...args) } }))
  service = await import("../../../services/metadata.service")
})

beforeEach(() => {
  exifResult = {}
  exifLoad = vi.fn(async () => exifResult)
})

afterEach(() => {
  resetCore()
})

const tag = (description: string) => ({ description })
const photo = (name = "a.jpg", size = 100) => new File([new Uint8Array(size)], name)

describe("extractMetadata (images)", () => {
  it("reads camera, exposure and size from the EXIF tags", async () => {
    exifResult = {
      file: { "Image Width": { value: 6000 }, "Image Height": { value: 4000 } },
      exif: {
        Make: tag(" Nikon "),
        Model: tag("Z6"),
        LensModel: tag("24-70mm"),
        ISOSpeedRatings: { value: [400] },
        ExposureTime: tag("1/250"),
        FNumber: tag("f/2.8"),
        FocalLength: tag("50 mm"),
        DateTimeOriginal: tag("2023:01:02 13:04:05")
      }
    }
    expect(await service.extractMetadata(photo())).toEqual({
      fileSize: 100,
      megapixels: 24,
      dimensions: { width: 6000, height: 4000 },
      isVideo: false,
      cameraMake: "Nikon",
      cameraModel: "Z6",
      lens: "24-70mm",
      iso: 400,
      shutterSpeed: "1/250",
      aperture: "f/2.8",
      focalLength: "50 mm",
      dateTaken: "2023:01:02 13:04:05"
    })
  })

  it("falls back to the other EXIF tag names", async () => {
    exifResult = {
      exif: {
        PixelXDimension: { value: 2000 },
        PixelYDimension: { value: 1000 },
        Lens: tag("Kit"),
        PhotographicSensitivity: { value: "800" },
        ShutterSpeedValue: tag("1/60"),
        ApertureValue: tag("f/4"),
        FocalLengthIn35mmFilm: tag("75 mm"),
        DateTimeDigitized: tag("2023:03:03 10:00:00")
      }
    }
    expect(await service.extractMetadata(photo())).toMatchObject({
      megapixels: 2,
      dimensions: { width: 2000, height: 1000 },
      lens: "Kit",
      iso: 800,
      shutterSpeed: "1/60",
      aperture: "f/4",
      focalLength: "75 mm",
      dateTaken: "2023:03:03 10:00:00"
    })
  })

  it("falls back to the last candidates and skips useless tag text", async () => {
    exifResult = {
      exif: {
        ImageWidth: { value: 1000 },
        ImageLength: { value: 1000 },
        Make: tag("Undefined"),
        Model: tag("   "),
        LensSpecification: tag("spec"),
        ISOSpeed: { value: 100 },
        MaxApertureValue: tag("f/1.4"),
        DateTime: tag("2020:01:01 00:00:00")
      }
    }
    expect(await service.extractMetadata(photo())).toMatchObject({
      megapixels: 1,
      cameraMake: undefined,
      cameraModel: undefined,
      lens: "spec",
      iso: 100,
      aperture: "f/1.4",
      dateTaken: "2020:01:01 00:00:00"
    })
  })

  it("uses the lens make as a last resort and ignores non-positive numbers", async () => {
    exifResult = {
      file: { "Image Width": { value: 0 }, "Image Height": { value: "abc" } },
      exif: { LensMake: tag("Sigma"), ISOSpeedRatings: { value: -1 }, PixelXDimension: { value: null } }
    }
    expect(await service.extractMetadata(photo())).toMatchObject({
      lens: "Sigma",
      iso: undefined,
      megapixels: 0,
      dimensions: { width: 0, height: 0 }
    })
  })

  it("copes with a file that has no EXIF at all", async () => {
    exifResult = {}
    expect(await service.extractMetadata(photo())).toMatchObject({ megapixels: 0, isVideo: false })
  })

  it("reads only the first 2 MB of a big file", async () => {
    const big = { name: "big.jpg", size: 3 * 1024 * 1024, slice: vi.fn(() => photo("head.jpg", 10)) }
    await service.extractMetadata(big as unknown as File)
    expect(big.slice).toHaveBeenCalledWith(0, 2 * 1024 * 1024)
  })

  it("returns the defaults and warns when EXIF reading fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    exifLoad = vi.fn(async () => {
      throw new Error("corrupt")
    })
    expect(await service.extractMetadata(photo("a.png", 7))).toEqual({
      fileSize: 7,
      megapixels: 0,
      dimensions: { width: 0, height: 0 },
      isVideo: false
    })
    expect(warn).toHaveBeenCalled()
  })

  it("treats an unknown extension as a plain image", async () => {
    expect(await service.extractMetadata(photo("noext"))).toMatchObject({ isVideo: false })
  })
})

describe("extractMetadata (RAW)", () => {
  const rawExif = () => ({ file: { "Image Width": { value: 160 }, "Image Height": { value: 120 } } })
  const raw = () => new File([new Uint8Array(8)], "shot.nef")
  /** A decoder whose `rawDimensions` answers `size` and counts its calls. */
  const decoderOf = (size: { width: number; height: number } | null) => {
    const rawDimensions = vi.fn(async () => size)
    const decoder: DecoderPort = { rawDimensions, decodeRaw: async () => null, rawThumbnail: async () => null }
    return { decoder, rawDimensions }
  }

  it("reports no size during the cheap folder scan: the EXIF size may be the thumbnail's", async () => {
    exifResult = rawExif()
    const { decoder, rawDimensions } = decoderOf({ width: 600, height: 400 })
    configureCore({ decoder })
    const meta = await service.extractMetadata(raw())
    expect(meta.dimensions).toEqual({ width: 0, height: 0 })
    expect(rawDimensions).not.toHaveBeenCalled()
  })

  it("replaces it with the real size from the platform decoder on the deep pass", async () => {
    exifResult = rawExif()
    const { decoder, rawDimensions } = decoderOf({ width: 600, height: 400 })
    configureCore({ decoder })
    const file = raw()
    const meta = await service.extractMetadata(file, true)
    expect(meta).toMatchObject({ dimensions: { width: 600, height: 400 }, megapixels: 0.2 })
    expect(rawDimensions).toHaveBeenCalledWith(file)
  })

  it("keeps the EXIF size when the decoder cannot read the RAW", async () => {
    exifResult = rawExif()
    configureCore({ decoder: decoderOf(null).decoder })
    const meta = await service.extractMetadata(raw(), true)
    expect(meta.dimensions).toEqual({ width: 160, height: 120 })
  })

  it("keeps the EXIF size when the platform has no decoder", async () => {
    exifResult = rawExif()
    const meta = await service.extractMetadata(raw(), true)
    expect(meta.dimensions).toEqual({ width: 160, height: 120 })
  })

  it("asks the decoder for a HEIC only when EXIF gave no size", async () => {
    const { decoder, rawDimensions } = decoderOf({ width: 600, height: 400 })
    configureCore({ decoder })
    const heic = () => new File([new Uint8Array(8)], "shot.heic")
    exifResult = rawExif()
    expect((await service.extractMetadata(heic(), true)).dimensions).toEqual({ width: 160, height: 120 })
    expect(rawDimensions).not.toHaveBeenCalled()
    exifResult = {}
    expect((await service.extractMetadata(heic(), true)).dimensions).toEqual({ width: 600, height: 400 })
  })

  it("does not run the deep pass for a standard image", async () => {
    exifResult = rawExif()
    const { decoder, rawDimensions } = decoderOf({ width: 600, height: 400 })
    configureCore({ decoder })
    const meta = await service.extractMetadata(photo(), true)
    expect(meta.dimensions).toEqual({ width: 160, height: 120 })
    expect(rawDimensions).not.toHaveBeenCalled()
  })
})

describe("extractMetadata (video)", () => {
  const clip = () => new File([new Uint8Array(20)], "clip.mp4")
  const unknown = { fileSize: 20, megapixels: 0, dimensions: { width: 0, height: 0 }, isVideo: true }
  const facts: VideoFacts = { duration: 0, width: 0, height: 0, fps: 0, bitrate: 0, tags: {} }
  const answer = (videoInfo?: DecoderPort["videoInfo"]) =>
    configureCore({
      decoder: {
        videoInfo,
        rawDimensions: async () => null,
        decodeRaw: async () => null,
        rawThumbnail: async () => null
      }
    })

  it("reads what the headers say", async () => {
    answer(async () => ({
      duration: 12.5,
      width: 1920,
      height: 1080,
      fps: 29.97002997,
      videoCodec: "h264",
      audioCodec: "aac",
      bitrate: 8_000_000,
      tags: { creation_time: "2023-01-02T13:04:05.000000Z", make: "Sony", model: "A7" }
    }))
    expect(await service.extractMetadata(clip())).toEqual({
      fileSize: 20,
      isVideo: true,
      megapixels: 2.1,
      dimensions: { width: 1920, height: 1080 },
      duration: 12.5,
      fps: 29.97,
      bitrate: 8_000_000,
      videoCodec: "AVC",
      audioCodec: "AAC",
      dateTaken: "2023-01-02T13:04:05.000000Z",
      cameraMake: "Sony",
      cameraModel: "A7"
    })
  })

  it("prefers the QuickTime tags", async () => {
    answer(async () => ({
      ...facts,
      tags: {
        "com.apple.quicktime.make": "Apple",
        "com.apple.quicktime.model": "iPhone",
        "com.apple.quicktime.creationdate": "2024-05-06T07:08:09+0700",
        creation_time: "x",
        make: "y"
      }
    }))
    expect(await service.extractMetadata(clip())).toMatchObject({
      cameraMake: "Apple",
      cameraModel: "iPhone",
      dateTaken: "2024-05-06T07:08:09+0700"
    })
  })

  it.each([
    ["mpeg2video", "MPEG Video"],
    ["pcm_s16le", "PCM"],
    ["cinepak", "CINEPAK"]
  ])("names the codec %s", async (videoCodec, shown) => {
    answer(async () => ({ ...facts, videoCodec }))
    expect((await service.extractMetadata(clip())).videoCodec).toBe(shown)
  })

  it("keeps the defaults and warns when reading fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    answer(() => Promise.reject(new Error("worker gone")))
    expect(await service.extractMetadata(clip())).toEqual(unknown)
    expect(warn).toHaveBeenCalled()
  })

  it.each([
    ["cannot open the file", async () => null],
    ["cannot read videos", undefined]
  ])("keeps the defaults when the platform %s", async (_, videoInfo) => {
    answer(videoInfo)
    expect(await service.extractMetadata(clip())).toEqual(unknown)
  })
})
