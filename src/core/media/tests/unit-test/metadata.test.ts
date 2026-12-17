import "@/test/node-env"
import { afterEach, beforeAll, beforeEach, describe, expect, it, mock, vi } from "bun:test"
import type { DecoderPort } from "../../../ports"
import { configureCore, resetCore } from "../../../ports"

let exifResult: unknown
let exifLoad: ReturnType<typeof vi.fn>
let mediaResult: unknown
let analyze: ReturnType<typeof vi.fn>

type Service = typeof import("../../metadata")
let service: Service

beforeAll(async () => {
  mock.module("exifreader", () => ({ default: { load: (...args: unknown[]) => exifLoad(...args) } }))
  mock.module("mediainfo.js", () => ({
    default: async () => ({ analyzeData: (...args: unknown[]) => analyze(...args) })
  }))
  service = await import("../../metadata")
})

beforeEach(() => {
  exifResult = {}
  exifLoad = vi.fn(async () => exifResult)
  mediaResult = {}
  analyze = vi.fn(async () => mediaResult)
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

  it("keeps the thumbnail size of the EXIF during the cheap folder scan", async () => {
    exifResult = rawExif()
    const { decoder, rawDimensions } = decoderOf({ width: 600, height: 400 })
    configureCore({ decoder })
    const meta = await service.extractMetadata(raw())
    expect(meta.dimensions).toEqual({ width: 160, height: 120 })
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

  it("reads the tracks reported by mediainfo", async () => {
    mediaResult = {
      media: {
        track: [
          {
            "@type": "General",
            Duration: "12.5",
            OverallBitRate: 8_000_000,
            Encoded_Date: "UTC 2023-01-02 13:04:05",
            Encoded_Hardware_CompanyName: "Sony",
            Model: "A7",
            extra: {}
          },
          { "@type": "Video", Width: 1920, Height: 1080, FrameRate: "29.97", Format: "AVC" },
          { "@type": "Audio", Format: "AAC" }
        ]
      }
    }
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
      dateTaken: "UTC 2023-01-02 13:04:05",
      cameraMake: "Sony",
      cameraModel: "A7"
    })
  })

  it("prefers the QuickTime make, model and creation date from the extra tags", async () => {
    mediaResult = {
      media: {
        track: [
          {
            "@type": "General",
            Encoded_Date: "ignored",
            extra: {
              "com.apple.quicktime.creationdate": "2023-05-05T10:00:00+0700",
              "com.apple.quicktime.make": "Apple",
              "com.apple.quicktime.model": "iPhone 15"
            }
          }
        ]
      }
    }
    expect(await service.extractMetadata(clip())).toMatchObject({
      dateTaken: "2023-05-05T10:00:00+0700",
      cameraMake: "Apple",
      cameraModel: "iPhone 15"
    })
  })

  it("also understands the underscore spelling of the QuickTime keys", async () => {
    mediaResult = {
      media: {
        track: [
          {
            "@type": "General",
            extra: {
              com_apple_quicktime_creationdate: "2023-06-06",
              com_apple_quicktime_make: "Apple",
              com_apple_quicktime_model: "iPhone 14"
            }
          }
        ]
      }
    }
    expect(await service.extractMetadata(clip())).toMatchObject({
      dateTaken: "2023-06-06",
      cameraMake: "Apple",
      cameraModel: "iPhone 14"
    })
  })

  it("walks down the list of date and model fallbacks", async () => {
    const make = (general: object) => ({ media: { track: [{ "@type": "General", ...general }] } })
    mediaResult = make({ Recorded_Date: "r", Encoded_Hardware_Name: "hw" })
    expect(await service.extractMetadata(clip())).toMatchObject({ dateTaken: "r", cameraModel: "hw" })
    mediaResult = make({ Tagged_Date: "t", Encoded_Application: "app" })
    expect(await service.extractMetadata(clip())).toMatchObject({ dateTaken: "t", cameraModel: "app" })
    mediaResult = make({ File_Modified_Date: "f", Writing_Application: "writer" })
    expect(await service.extractMetadata(clip())).toMatchObject({ dateTaken: "f", cameraModel: "writer" })
  })

  it("takes duration and bitrate from the video track when the general track has none", async () => {
    mediaResult = { media: { track: [{ "@type": "Video", Duration: 3, BitRate: 500, Width: 10 }] } }
    expect(await service.extractMetadata(clip())).toMatchObject({
      duration: 3,
      bitrate: 500,
      dimensions: { width: 10, height: 0 },
      videoCodec: undefined,
      audioCodec: undefined
    })
  })

  it("leaves the duration out when it is not positive", async () => {
    mediaResult = { media: { track: [{ "@type": "General", Duration: 0 }] } }
    expect((await service.extractMetadata(clip())).duration).toBeUndefined()
  })

  it("copes with a result without tracks", async () => {
    mediaResult = undefined
    expect(await service.extractMetadata(clip())).toMatchObject({ isVideo: true, megapixels: 0 })
  })

  it("feeds mediainfo the size and chunks of the file", async () => {
    const file = new File([new Uint8Array([1, 2, 3, 4, 5, 6])], "clip.mov")
    analyze = vi.fn(async (getSize: () => number, readChunk: (n: number, o: number) => Promise<Uint8Array>) => {
      expect(getSize()).toBe(6)
      expect(Array.from(await readChunk(2, 3))).toEqual([4, 5])
      return {}
    })
    await service.extractMetadata(file)
    expect(analyze).toHaveBeenCalledTimes(1)
  })

  it("returns the defaults when mediainfo fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    analyze = vi.fn(async () => {
      throw new Error("wasm")
    })
    expect(await service.extractMetadata(clip())).toEqual({
      fileSize: 20,
      megapixels: 0,
      dimensions: { width: 0, height: 0 },
      isVideo: true
    })
  })
})

describe("parseCaptureDate", () => {
  const local = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) =>
    new Date(y, mo - 1, d, h, mi, s).getTime()

  it.each([
    ["EXIF colon format", "2023:01:02 13:04:05", local(2023, 1, 2, 13, 4, 5)],
    ["dashed format", "2023-01-02 13:04:05", local(2023, 1, 2, 13, 4, 5)],
    ["mediainfo UTC prefix", "UTC 2023-01-02 13:04:05", local(2023, 1, 2, 13, 4, 5)],
    ["date only", "2023:01:02", local(2023, 1, 2)]
  ])("parses the %s", (_, input, expected) => {
    expect(service.parseCaptureDate(input)).toBe(expected)
  })

  it("parses ISO 8601 with a timezone", () => {
    expect(service.parseCaptureDate("2023-01-02T13:04:05Z")).toBe(Date.UTC(2023, 0, 2, 13, 4, 5))
  })

  it.each([undefined, "", "not a date"])("returns null for %j", input => {
    expect(service.parseCaptureDate(input)).toBeNull()
  })

  it("parses ISO text with a T, and falls back to the engine for odd text", () => {
    const d = (y: number, mo: number, day: number, h = 0, mi = 0) => new Date(y, mo - 1, day, h, mi)
    expect(service.parseCaptureDate("2023-01-02T13:04:05")).toBe(d(2023, 1, 2, 13, 4).getTime() + 5000)
    // no ISO shape: the engine fallback parses the original text
    expect(service.parseCaptureDate("Jan 5 2023")).toBe(new Date("Jan 5 2023").getTime())
    expect(service.parseCaptureDate("Tuesday")).toBeNull()
  })
})
