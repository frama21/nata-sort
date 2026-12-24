import { afterEach, describe, expect, it, jest } from "bun:test"
import { stubGlobal, unstubAllGlobals } from "@/test/globals"
import { decodeHevc, hevcCodec } from "../../heif-hevc"
import type { HeifPicture } from "../../heif-reader"
import { HVCC } from "./heif-fakes"

/** How the fake device behaves. */
interface Device {
  supported?: boolean
  /** What happens to a chunk: a frame, nothing, an error of this name, or silence. */
  decode?: "frame" | "drop" | "silent" | { error: string }
  frame?: { width: number; height: number; colorSpace?: Partial<VideoColorSpace> }
  context?: boolean[]
}

let configs: VideoDecoderConfig[] = []
let draws: number[][] = []
let transforms: number[][] = []
let sizes: [number, number][] = []
let closedFrames = 0
let closedDecoders = 0

const stubDevice = ({ supported = true, decode = "frame", frame, context = [true, true] }: Device = {}) => {
  configs = []
  draws = []
  transforms = []
  sizes = []
  closedFrames = closedDecoders = 0
  stubGlobal(
    "EncodedVideoChunk",
    class {
      timestamp: number
      constructor(init: { timestamp: number }) {
        this.timestamp = init.timestamp
      }
    }
  )
  stubGlobal(
    "VideoDecoder",
    class {
      static isConfigSupported = async () => ({ supported })
      state = "unconfigured"
      init: VideoDecoderInit
      waiting = false
      constructor(init: VideoDecoderInit) {
        this.init = init
      }
      configure(config: VideoDecoderConfig) {
        configs.push(config)
        this.state = "configured"
      }
      decode({ timestamp }: { timestamp: number }) {
        if (decode === "silent") this.waiting = true
        else if (typeof decode === "object") {
          this.state = "closed"
          this.init.error(Object.assign(new Error("no"), { name: decode.error }) as DOMException)
        } else if (decode === "frame") {
          this.init.output({
            timestamp,
            displayWidth: frame?.width ?? 512,
            displayHeight: frame?.height ?? 512,
            colorSpace: frame?.colorSpace ?? {},
            close: () => void closedFrames++
          } as unknown as VideoFrame)
        }
      }
      flush() {
        return this.waiting ? new Promise<void>(() => {}) : Promise.resolve()
      }
      close() {
        this.state = "closed"
        closedDecoders++
      }
    }
  )
  let canvases = 0
  stubGlobal(
    "OffscreenCanvas",
    class {
      constructor(width: number, height: number) {
        sizes.push([width, height])
      }
      getContext() {
        if (!context[canvases++]) return null
        return {
          drawImage: (_source: unknown, ...rect: number[]) => void draws.push(rect),
          setTransform: (...matrix: number[]) => void transforms.push(matrix),
          getImageData: (_x: number, _y: number, width: number, height: number) => ({ width, height })
        }
      }
    }
  )
}

/** A 1000 x 500 picture in two 512 px tiles. */
const picture = (over: Partial<HeifPicture> = {}): HeifPicture => ({
  codec: "hvc1",
  width: 1000,
  height: 500,
  columns: 2,
  tileWidth: 512,
  tileHeight: 512,
  samples: [1, 2].map(() => ({ config: new Uint8Array(HVCC), data: async () => new Uint8Array([0]) })),
  transforms: [],
  ...over
})

afterEach(() => {
  unstubAllGlobals()
  jest.useRealTimers()
})

describe("hevcCodec", () => {
  it("names the profile, level and constraints", () => {
    expect(hevcCodec(new Uint8Array(HVCC))).toBe("hvc1.1.6.L93.90")
    const main10 = [1, 0x62, 0x20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 153]
    expect(hevcCodec(new Uint8Array(main10))).toBe("hvc1.A2.4.H153")
  })
})

describe("decodeHevc", () => {
  it("draws each tile where it belongs, scaled as it arrives, and closes every frame", async () => {
    stubDevice()
    const pixels = await decodeHevc(picture(), 500)
    expect(pixels).toMatchObject({ width: 500, height: 250 })
    expect(sizes).toEqual([
      [500, 250],
      [500, 250]
    ])
    expect(draws.slice(0, 2)).toEqual([
      [0, 0, 512, 512, 0, 0, 256, 256],
      [0, 0, 512, 512, 256, 0, 256, 256]
    ])
    expect(transforms).toEqual([[1, 0, 0, 1, 0, 0]])
    expect([closedFrames, closedDecoders]).toEqual([2, 1])
    expect(configs).toHaveLength(1)
    expect(configs[0]).toMatchObject({ codec: "hvc1.1.6.L93.90", colorSpace: undefined })
  })

  it("configures the decoder again for a tile with parameter sets of its own", async () => {
    stubDevice()
    const other = new Uint8Array(HVCC)
    other[12] = 120
    const samples = [new Uint8Array(HVCC), other].map(config => ({
      config,
      data: async () => new Uint8Array([0])
    }))
    expect(await decodeHevc(picture({ samples }), 500)).toMatchObject({ width: 500 })
    expect(configs.map(c => c.codec)).toEqual(["hvc1.1.6.L93.90", "hvc1.1.6.L120.90"])
    expect(draws).toHaveLength(3)
  })

  it("turns the picture once, at its own size when that is small enough", async () => {
    stubDevice({ frame: { width: 300, height: 200 } })
    const pixels = await decodeHevc(picture({ transforms: [{ kind: "rotate", quarters: 1 }] }), 4096)
    expect(pixels).toMatchObject({ width: 500, height: 1000 })
    expect(draws[0]).toEqual([0, 0, 300, 200, 0, 0, 300, 200])
    expect(transforms).toEqual([[0, -1, 1, 0, 0, 1000]])
  })

  it("passes a described colour on, as sRGB when an ICC profile says what the colours are", async () => {
    stubDevice()
    await decodeHevc(picture({ nclx: { primaries: 12, transfer: 13, matrix: 6, fullRange: true } }), 500)
    expect(configs[0].colorSpace).toEqual({
      primaries: "smpte432" as VideoColorPrimaries,
      transfer: "iec61966-2-1",
      matrix: "smpte170m",
      fullRange: true
    })
    stubDevice()
    await decodeHevc(picture({ nclx: { primaries: 2, transfer: 2, matrix: 2, fullRange: false } }), 500)
    expect(configs[0].colorSpace).toEqual({ primaries: null, transfer: null, matrix: null, fullRange: false })
    stubDevice()
    const nclx = { primaries: 12, transfer: 13, matrix: 1, fullRange: false }
    await decodeHevc(picture({ icc: new Uint8Array(1), nclx }), 500)
    expect(configs[0].colorSpace).toEqual({
      primaries: "bt709",
      transfer: "iec61966-2-1",
      matrix: "bt709",
      fullRange: false
    })
  })

  it("asks the stream for its matrix and range when only an ICC profile describes the colour", async () => {
    stubDevice({ frame: { width: 512, height: 512, colorSpace: { matrix: "bt709", fullRange: false } } })
    await decodeHevc(picture({ icc: new Uint8Array(1) }), 500)
    expect(configs.map(c => c.colorSpace?.matrix)).toEqual(["smpte170m", "bt709"])
    expect(configs[1].colorSpace?.fullRange).toBe(false)
    expect(closedDecoders).toBe(2)
    stubDevice()
    await decodeHevc(picture({ icc: new Uint8Array(1) }), 500)
    expect(configs[1].colorSpace).toMatchObject({ matrix: "smpte170m", fullRange: true })
  })

  it("says unsupported for a device without the decoder", async () => {
    stubGlobal("VideoDecoder", undefined)
    expect(await decodeHevc(picture(), 500)).toBe("unsupported")
    stubDevice({ supported: false })
    expect(await decodeHevc(picture(), 500)).toBe("unsupported")
    stubDevice({ decode: { error: "NotSupportedError" } })
    expect(await decodeHevc(picture(), 500)).toBe("unsupported")
  })

  it("is null for damaged data, a missing frame or no canvas", async () => {
    for (const device of [
      { decode: { error: "EncodingError" } },
      { decode: "drop" as const },
      { context: [false] },
      { context: [true, false] }
    ]) {
      stubDevice(device)
      expect(await decodeHevc(picture(), 500)).toBeNull()
    }
    stubDevice()
    const unreadable = { config: new Uint8Array(HVCC), data: () => Promise.reject(new RangeError("past the end")) }
    expect(await decodeHevc(picture({ samples: [unreadable] }), 500)).toBeNull()
  })

  it("is null when drawing fails, with the frame closed", async () => {
    stubDevice()
    const paint = {
      drawImage: () => {
        throw new Error("lost")
      }
    }
    stubGlobal(
      "OffscreenCanvas",
      class {
        getContext = () => paint
      }
    )
    expect(await decodeHevc(picture(), 500)).toBeNull()
    expect(closedFrames).toBe(2)
  })

  it("gives up on a decoder that never answers, and closes it", async () => {
    stubDevice({ decode: "silent" })
    jest.useFakeTimers()
    const result = decodeHevc(picture(), 500)
    for (let i = 0; i < 20; i++) await Promise.resolve()
    jest.advanceTimersByTime(15_000)
    expect(await result).toBeNull()
    expect(closedDecoders).toBe(1)
  })
})
