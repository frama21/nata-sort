import "@/test/node-env"
import { afterEach, beforeAll, beforeEach, describe, expect, it, mock, vi } from "bun:test"

import { stubGlobal, unstubAllGlobals } from "@/test/globals"
import type { OpenVideo } from "../../engines/video/nata-video.mjs"
import { audioStream, fakeVideo, openFrames, ownStreams, resetFrames, stream } from "./video-fakes"
import { device, stubDevice } from "./webcodecs-fakes"

/** What `open` of the fake engine answers for the file name. */
let videos: Record<string, () => OpenVideo> = {}
let read: [number, number][] = []
let createCalls = 0
let createFails = false
let handler: typeof import("../../video-worker-handler")
let engine: typeof import("../../video-engine")
let jobs: typeof import("../../video-jobs")

beforeAll(async () => {
  mock.module("../../engines/video/nata-video.mjs", () => ({
    default: async () => {
      createCalls++
      if (createFails) throw new Error("no wasm")
      return {
        open: (source: { size: number; read(o: number, n: number): Uint8Array }) => {
          const name = new TextDecoder().decode(source.read(0, source.size))
          const make = videos[name]
          if (!make) throw new Error("unreadable")
          return make()
        }
      }
    }
  }))
  engine = await import("../../video-engine")
  handler = await import("../../video-worker-handler")
  jobs = await import("../../video-jobs")
})

/** The fake reader hands out the bytes a test put into the blob. */
const bytes = new Map<Blob, Uint8Array>()
const file = (name: string) => {
  const data = new TextEncoder().encode(name)
  return {
    size: data.length,
    slice: (from: number, to: number) => {
      read.push([from, to])
      const blob = new Blob()
      bytes.set(blob, data.slice(from, to))
      return blob
    }
  } as unknown as File
}

let canvases: FakeCanvas[] = []
let noContext = false
let deviceLight: (pts: number) => number = () => 100

class FakeCanvas {
  width: number
  height: number
  drawn: unknown[][] = []
  turns: number[] = []
  constructor(width: number, height: number) {
    this.width = width
    this.height = height
    canvases.push(this)
  }
  getContext() {
    if (noContext) return null
    return {
      save: () => {},
      restore: () => {},
      translate: () => {},
      rotate: (angle: number) => void this.turns.push(angle),
      drawImage: (...args: unknown[]) => void this.drawn.push(args),
      getImageData: () => {
        const frame = this.drawn.at(-1)![0] as { data: Uint8Array | null; timestamp: number }
        const value = frame.data?.[0] ?? deviceLight(frame.timestamp / 1e6)
        return { data: new Uint8Array([value, value, value, 255]) }
      }
    }
  }
  async convertToBlob(options: { type: string }) {
    return new Blob(["jpeg"], options)
  }
}

let posted: Record<string, unknown>[] = []
let transfers: unknown[][] = []
const post = (message: unknown, transfer?: Transferable[]) => {
  posted.push(message as Record<string, unknown>)
  transfers.push(transfer ?? [])
}

beforeEach(() => {
  videos = {}
  read = []
  posted = []
  transfers = []
  canvases = []
  noContext = false
  deviceLight = () => 100
  createFails = false
  resetFrames()
  stubGlobal(
    "FileReaderSync",
    class {
      readAsArrayBuffer(blob: Blob) {
        return bytes.get(blob)!.buffer
      }
    }
  )
  stubDevice()
  stubGlobal("OffscreenCanvas", FakeCanvas)
})

afterEach(() => unstubAllGlobals())

describe("openVideoFile", () => {
  it("tries the engine again after it failed to load, then keeps it", async () => {
    videos.a = () => fakeVideo().open
    createFails = true
    await expect(engine.openVideoFile(file("a"))).rejects.toThrow("no wasm")
    createFails = false
    await engine.openVideoFile(file("a"))
    await engine.openVideoFile(file("a"))
    expect(createCalls).toBe(2)
    expect(read[0]).toEqual([0, 1])
  })
})

describe("info job", () => {
  it("answers the facts and closes the file", async () => {
    const made = fakeVideo({
      info: { tags: { make: "x" } },
      streams: [stream({ width: 1920, height: 1080, fps: 25 }), audioStream()]
    })
    videos.a = () => made.open
    await handler.createVideoHandler(post)({ op: "info", file: file("a") })
    expect(posted[0]).toEqual({
      facts: {
        duration: 2,
        width: 1920,
        height: 1080,
        fps: 25,
        videoCodec: "h264",
        audioCodec: "aac",
        bitrate: 1000,
        tags: { make: "x" }
      }
    })
    expect(made.calls.closed).toBe(1)
  })

  it("answers null for a file the engine cannot open", async () => {
    await handler.createVideoHandler(post)({ op: "info", file: file("bad") })
    expect(posted[0]).toEqual({ facts: null })
  })

  it("leaves the picture and sound facts empty without those streams", () => {
    expect(jobs.videoFacts(fakeVideo({ streams: [] }).open)).toMatchObject({ width: 0, height: 0, fps: 0 })
  })
})

describe("thumbnail job", () => {
  const thumbnail = async (options: Parameters<typeof fakeVideo>[0]) => {
    const made = fakeVideo({ streams: ownStreams(), ...options })
    videos.a = () => made.open
    await handler.createVideoHandler(post)({ op: "thumbnail", file: file("a") })
    return { ...made, blob: posted.at(-1)!.blob as Blob | null }
  }
  const own = (over: Parameters<typeof stream>[0]) => [stream({ codec: "mpeg4", decodable: true, ...over })]

  it("draws a picture from a little way in, turned upright, no larger than 512 px", async () => {
    const { blob, calls } = await thumbnail({
      seconds: 20,
      streams: own({ width: 1920, height: 1080, displayWidth: 1920, displayHeight: 1080, rotation: 90 })
    })
    expect(blob!.type).toBe("image/jpeg")
    expect(calls.seeks).toEqual([2])
    expect(calls.maxSides[0]).toBe(512)
    expect([canvases[0].width, canvases[0].height]).toEqual([288, 512])
    expect(canvases[0].turns).toEqual([Math.PI / 2])
    expect(openFrames).toBe(0)
  })

  it.each([
    ["the later picture is brighter", (t: number) => (t > 5 ? 90 : 3)],
    ["the later picture is darker", (t: number) => (t > 5 ? 0 : 5)]
  ])("looks further on when the first is nearly black and %s", async (_, light) => {
    const { calls, blob } = await thumbnail({ seconds: 20, light })
    expect(calls.seeks).toEqual([2, 10])
    expect(canvases).toHaveLength(2)
    expect(blob).not.toBeNull()
  })

  it("works without a known duration", async () => {
    const { calls } = await thumbnail({ info: { duration: 0 }, light: () => 0 })
    expect(calls.seeks).toEqual([1, 3])
  })

  it.each([
    ["no picture stream", { streams: [audioStream()] }],
    ["no picture can be decoded", { blind: true }],
    ["no packets", { seconds: 0 }]
  ])("answers null with %s", async (_, options) => {
    expect((await thumbnail(options)).blob).toBeNull()
  })

  it("takes the picture the decoder holds back until the end", async () => {
    const made = fakeVideo({ seconds: 1, streams: ownStreams() })
    const decode = made.open.decodeVideo
    made.open.decodeVideo = packet => (packet ? [] : decode(made.packets[0]))
    expect(await jobs.videoPicture(made.open)).not.toBeNull()
  })

  it("gives up after too many packets", async () => {
    const made = fakeVideo({ seconds: 400, blind: true, streams: ownStreams() })
    expect(await jobs.videoPicture(made.open)).toBeNull()
  })

  it("gives up when the pictures are too far apart", async () => {
    const made = fakeVideo({ seconds: 200, streams: ownStreams() })
    for (const packet of made.packets) packet.stream = 1
    expect(await jobs.videoPicture(made.open)).toBeNull()
  })

  it("answers null without a 2D canvas", async () => {
    noContext = true
    expect((await thumbnail({})).blob).toBeNull()
    expect(openFrames).toBe(0)
  })

  it("has the device decode the key frame of a codec NATA does not", async () => {
    const { blob, calls } = await thumbnail({ seconds: 20, streams: [stream()] })
    expect(blob!.type).toBe("image/jpeg")
    expect(calls.decoded).toBe(0)
    expect(device.decoders[0].chunks.map(chunk => chunk.type)).toEqual(["key", "delta", "delta"])
    expect((canvases[0].drawn[0][0] as { timestamp: number }).timestamp).toBe(2_000_000)
    expect(openFrames).toBe(0)
  })

  it.each(["none", "silent"] as const)("answers null when the device's decoder is %s", async how => {
    device.picture = how
    expect((await thumbnail({ streams: [stream()] })).blob).toBeNull()
  })

  it("keeps what came out before the device's decoder failed", async () => {
    device.picture = "flush-fails"
    deviceLight = () => 90
    await thumbnail({ streams: [stream()] })
    expect(openFrames).toBe(0)
  })

  it("skips to the key frame, and answers null without one", async () => {
    const made = fakeVideo({ streams: [stream()] })
    for (const packet of made.packets) packet.key = false
    expect(await jobs.videoPicture(made.open)).toBeNull()
  })
})

describe("player messages", () => {
  it("opens, then answers pulls with transferred pictures and sound", async () => {
    videos.a = () => fakeVideo().open
    const handle = handler.createVideoHandler(post)
    await handle({ op: "open", file: file("a") })
    expect(posted[0]).toEqual({
      type: "open",
      duration: 2,
      shape: { width: 640, height: 360, rotation: 0 },
      hasSound: true,
      fps: 10,
      soundUnsupported: undefined
    })
    await handle({ op: "pull", gen: 0, frames: 2, audioUntil: 0.2, time: 0 })
    expect(posted[1]).toMatchObject({ type: "chunk", gen: 0, end: false })
    expect(transfers[1].length).toBeGreaterThan(2)
    await handle({ op: "pull", gen: 1, seek: 1.5, frames: 1, audioUntil: 1.6, time: 0 })
    expect((posted[2].frames as { pts: number }[])[0].pts).toBe(1.5)
  })

  it("opens a file with sound only, and limits the picture to 1920 px", async () => {
    videos.a = () => fakeVideo({ streams: [audioStream()] }).open
    videos.b = () =>
      fakeVideo({ streams: [stream({ width: 3840, height: 2160, displayWidth: 0, displayHeight: 0 })] }).open
    const handle = handler.createVideoHandler(post)
    await handle({ op: "open", file: file("a") })
    expect(posted[0]).toMatchObject({ shape: null, fps: 0 })
    await handle({ op: "open", file: file("b") })
    expect(posted[1]).toMatchObject({ shape: { width: 1920, height: 1080 }, hasSound: false })
  })

  it.each(["bad", "empty"])("says it failed for a %s file, and for a pull without a file", async name => {
    videos.empty = () => fakeVideo({ streams: [] }).open
    const handle = handler.createVideoHandler(post)
    await handle({ op: "open", file: file(name) })
    await handle({ op: "pull", gen: 0, frames: 1, audioUntil: 1, time: 0 })
    expect(posted).toEqual([{ type: "failed" }, { type: "failed" }])
  })

  it("names the codec nothing here can decode, and a sound that is left out", async () => {
    device.picture = "none"
    videos.a = () => fakeVideo().open
    await handler.createVideoHandler(post)({ op: "open", file: file("a") })
    expect(posted[0]).toEqual({ type: "failed", codec: "h264" })
    device.picture = "works"
    device.sound = "none"
    await handler.createVideoHandler(post)({ op: "open", file: file("a") })
    expect(posted[1]).toMatchObject({ type: "open", hasSound: false, soundUnsupported: "aac" })
  })

  it("is wired to the worker's messages", async () => {
    const sent: unknown[] = []
    const scope = { postMessage: (message: unknown) => sent.push(message) } as unknown as {
      onmessage: (event: { data: unknown }) => void
    }
    stubGlobal("self", scope)
    await import("../../video.worker")
    scope.onmessage({ data: { op: "info", file: file("bad") } })
    await vi.waitFor(() => expect(sent).toEqual([{ facts: null }]))
  })
})
