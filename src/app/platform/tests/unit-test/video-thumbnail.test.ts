import { beforeEach, describe, expect, it, vi } from "bun:test"

import * as engine from "../../video-info"
import { videoThumbnail } from "../../video-thumbnail"

/** How the fake decoder treats a file, keyed by the file name. */
interface Clip {
  /** Frame size; 0 is a file without a picture. */
  width?: number
  height?: number
  duration?: number
  /** Brightness (0-255) of the frame at a time. */
  light?: (time: number) => number
  /** `error`: cannot play. `silent`: no event ever. `no-seek`: only the first seek is answered. */
  fail?: "error" | "silent" | "no-seek"
  /** The canvas has no 2D context, or gives no blob. */
  canvas?: "no-context" | "no-blob"
}

let clips: Record<string, Clip> = {}
let videos: FakeVideo[] = []
let seeks: number[] = []
let drawn: { width: number; height: number; time: number }[] = []
let encoded: { time: number; type?: string }[] = []
let urls: Map<string, string>
let revoked: string[] = []
let alive = 0
let mostAlive = 0

/** A `<video>` that decodes nothing: it fires the events its clip describes. */
class FakeVideo extends EventTarget {
  muted = false
  preload = ""
  playsInline = false
  released = false
  clip: Clip = {}
  time = 0

  get videoWidth() {
    return this.clip.width ?? 1920
  }
  get videoHeight() {
    return this.clip.height ?? 1080
  }
  get duration() {
    return this.clip.duration ?? 60
  }
  get currentTime() {
    return this.time
  }
  set currentTime(time: number) {
    this.time = time
    seeks.push(time)
    if (this.clip.fail === "no-seek" && seeks.length > 1) return
    queueMicrotask(() => this.dispatchEvent(new Event("seeked")))
  }
  set src(url: string) {
    this.clip = clips[urls.get(url)!] ?? {}
    mostAlive = Math.max(mostAlive, ++alive)
    if (this.clip.fail === "silent") return
    queueMicrotask(() => this.dispatchEvent(new Event(this.clip.fail === "error" ? "error" : "loadeddata")))
  }
  removeAttribute(name: string) {
    if (name === "src") alive--
  }
  load() {
    this.released = true
  }
}

/**
 * A canvas that remembers which frame was drawn on it.
 * @param video The video that is being decoded.
 * @returns The fake canvas.
 */
function fakeCanvas(video: FakeVideo) {
  const clip = video.clip
  let time = 0
  const canvas = {
    width: 0,
    height: 0,
    getContext: () =>
      clip.canvas === "no-context"
        ? null
        : {
            drawImage: () => {
              time = video.currentTime
              drawn.push({ width: canvas.width, height: canvas.height, time })
            },
            getImageData: () => ({ data: new Uint8ClampedArray(64).fill(clip.light?.(time) ?? 128) })
          },
    toBlob: (done: (blob: Blob | null) => void, type?: string) => {
      encoded.push({ time, type })
      // Asynchronous, as in a browser.
      setImmediate(() => done(clip.canvas === "no-blob" ? null : new Blob(["jpeg"])))
    }
  }
  return canvas
}

const file = (name: string, clip: Clip = {}) => {
  clips[name] = clip
  return new File(["x"], name)
}

beforeEach(() => {
  clips = {}
  videos = []
  seeks = []
  drawn = []
  encoded = []
  urls = new Map()
  revoked = []
  alive = 0
  mostAlive = 0
  let made = 0
  vi.spyOn(engine, "engineThumbnail").mockResolvedValue(null)
  vi.spyOn(URL, "createObjectURL").mockImplementation(source => {
    const url = `blob:${++made}`
    urls.set(url, (source as File).name ?? "thumbnail")
    return url
  })
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(url => void revoked.push(url))
  vi.spyOn(document, "createElement").mockImplementation(((tag: string) => {
    if (tag !== "video") return fakeCanvas(videos.at(-1)!)
    videos.push(new FakeVideo())
    return videos.at(-1)
  }) as unknown as typeof document.createElement)
})

/** Every object URL of a source file is revoked and every decoder released. */
function expectCleanedUp() {
  for (const [url, name] of urls) if (name !== "thumbnail") expect(revoked).toContain(url)
  expect(videos.every(v => v.released)).toBe(true)
  expect(alive).toBe(0)
}

describe("videoThumbnail", () => {
  it("returns the URL of a JPEG at most 512 px long of the frame at 10%", async () => {
    const url = await videoThumbnail(file("a.mp4", { duration: 20 }))

    expect(urls.get(url!)).toBe("thumbnail")
    expect(revoked).not.toContain(url)
    expect(drawn).toEqual([{ width: 512, height: 288, time: 2 }])
    expect(encoded).toEqual([{ time: 2, type: "image/jpeg" }])
    expect([videos[0].muted, videos[0].preload, videos[0].playsInline]).toEqual([true, "auto", true])
    expectCleanedUp()
  })

  it("keeps a small portrait video at its own size", async () => {
    await videoThumbnail(file("a.mp4", { width: 240, height: 426 }))

    expect(drawn[0]).toMatchObject({ width: 240, height: 426 })
  })

  it.each([
    [600, 3],
    [Infinity, 1],
    [Number.NaN, 1],
    [0, 1]
  ])("seeks a video of duration %p to %p s", async (duration, time) => {
    expect(await videoThumbnail(file("a.mp4", { duration }))).not.toBeNull()
    expect(seeks).toEqual([time])
  })

  it("takes a later frame when the first is nearly black", async () => {
    await videoThumbnail(file("a.mp4", { duration: 20, light: t => (t > 2 ? 90 : 3) }))

    expect(seeks).toEqual([2, 10])
    expect(encoded[0].time).toBe(10)
  })

  it("keeps the first frame when the later one is darker", async () => {
    await videoThumbnail(file("a.mp4", { duration: 20, light: t => (t > 2 ? 0 : 5) }))

    expect(encoded[0].time).toBe(2)
  })

  it("keeps the dark frame when the later seek never ends", async () => {
    vi.useFakeTimers()
    const result = videoThumbnail(file("a.mp4", { fail: "no-seek", light: () => 0 }))
    for (let i = 0; i < 20; i++) await Promise.resolve()
    vi.advanceTimersByTime(10_000)

    expect(await result).not.toBeNull()
    expectCleanedUp()
    vi.useRealTimers()
  })

  it.each([
    ["cannot be played", { fail: "error" }],
    ["has no picture", { width: 0, height: 0 }],
    ["meets no 2D canvas", { canvas: "no-context" }],
    ["cannot be encoded", { canvas: "no-blob" }]
  ] as [string, Clip][])("gives null when the file %s", async (_, clip) => {
    expect(await videoThumbnail(file("x.avi", clip))).toBeNull()
    expectCleanedUp()
  })

  it("gives up after 10 s when no event comes", async () => {
    vi.useFakeTimers()
    const done = vi.fn()
    const result = videoThumbnail(file("a.mp4", { fail: "silent" })).then(done)
    for (let i = 0; i < 20; i++) await Promise.resolve()
    vi.advanceTimersByTime(9_999)
    for (let i = 0; i < 20; i++) await Promise.resolve()
    expect(done).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    await result

    expect(done).toHaveBeenCalledWith(null)
    expectCleanedUp()
    vi.useRealTimers()
  })

  it("asks the engine for the frame the browser cannot give", async () => {
    vi.spyOn(engine, "engineThumbnail").mockResolvedValue("blob:engine")
    expect(await videoThumbnail(file("x.avi", { fail: "error" }))).toBe("blob:engine")
    expect(await videoThumbnail(file("a.mp4"))).not.toBe("blob:engine")
  })

  it("decodes one file at a time, also after one that failed", async () => {
    const results = await Promise.all([
      videoThumbnail(file("a.mp4")),
      videoThumbnail(file("b.avi", { fail: "error" })),
      videoThumbnail(file("c.mp4"))
    ])

    expect(results.map(Boolean)).toEqual([true, false, true])
    expect(mostAlive).toBe(1)
  })
})
