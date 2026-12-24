import { afterEach, beforeEach, describe, expect, it, spyOn, vi } from "bun:test"

import type { VideoPlayerState } from "@/core/ports"
import { stubGlobal, unstubAllGlobals } from "@/test/globals"
import { createVideoPlayer } from "../../video-player"
import type { PlayerAnswer, VideoRequest } from "../../video-protocol.types"
import { FakeFrame, openFrames, resetFrames } from "./video-fakes"

let workers: FakeWorker[] = []
let contexts: FakeAudio[] = []
let time = 0
let paint: FrameRequestCallback[] = []
let resumeFails = false

class FakeWorker {
  sent: VideoRequest[] = []
  terminated = false
  onmessage: ((event: { data: PlayerAnswer }) => void) | null = null
  onerror: (() => void) | null = null
  constructor() {
    workers.push(this)
  }
  postMessage(request: VideoRequest) {
    this.sent.push(request)
  }
  terminate() {
    this.terminated = true
  }
  say(data: PlayerAnswer) {
    this.onmessage!({ data })
  }
}

class FakeSource {
  buffer: { duration: number } | null = null
  onended: (() => void) | null = null
  started: [number, number] | null = null
  stopped = false
  connect() {}
  start(when: number, offset: number) {
    this.started = [when, offset]
  }
  stop() {
    this.stopped = true
  }
}

class FakeAudio {
  state = "suspended"
  currentTime = 100
  destination = {}
  gain = { value: 1 }
  sources: FakeSource[] = []
  constructor() {
    contexts.push(this)
  }
  createGain() {
    return { gain: this.gain, connect: () => {} }
  }
  createBuffer(_channels: number, samples: number, rate: number) {
    return { duration: samples / rate, copyToChannel: () => {} }
  }
  createBufferSource() {
    const source = new FakeSource()
    this.sources.push(source)
    return source
  }
  async resume() {
    if (resumeFails) throw new Error("not allowed")
    this.state = "running"
  }
  async close() {
    this.state = "closed"
  }
}

const drawn: unknown[] = []
const canvas = {
  width: 0,
  height: 0,
  getContext: () => ({
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {},
    drawImage: (frame: { timestamp: number }) => void drawn.push(frame.timestamp / 1e6)
  })
}

const frame = (pts: number) => ({
  pts,
  frame: new FakeFrame(null, { timestamp: pts * 1e6 }) as unknown as VideoFrame
})
const sound = (pts: number) => ({ pts, sampleRate: 100, planes: [new Float32Array(10)] })
const open = (over: Partial<Extract<PlayerAnswer, { type: "open" }>> = {}): PlayerAnswer => ({
  type: "open",
  duration: 2,
  shape: { width: 640, height: 360, rotation: 0 },
  hasSound: true,
  fps: 10,
  ...over
})
/** Pictures and sound at 0.1 s steps from `from`. */
const chunk = (from: number, count: number, gen = 0, end = false): PlayerAnswer => {
  const at = Array.from({ length: count }, (_, i) => Math.round((from + i / 10) * 10) / 10)
  return { type: "chunk", gen, frames: at.map(frame), sounds: at.map(sound), end, blend: false }
}

let states: VideoPlayerState[] = []
const last = () => states.at(-1)!

const start = () => {
  const player = createVideoPlayer(new File(["x"], "a.avi"), canvas, state => states.push(state))
  return { player, worker: workers.at(-1)! }
}

/** Lets the clocks move and paints a frame. */
const pass = (seconds: number) => {
  time += seconds * 1000
  for (const context of contexts) if (context.state === "running") context.currentTime += seconds
  for (const callback of paint.splice(0)) callback(time)
}
const settle = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve()
}
const pulls = (worker: FakeWorker) => worker.sent.filter(r => r.op === "pull")

beforeEach(() => {
  workers = []
  contexts = []
  states = []
  drawn.length = 0
  paint = []
  time = 0
  resumeFails = false
  resetFrames()
  vi.useFakeTimers()
  spyOn(performance, "now").mockImplementation(() => time)
  stubGlobal("Worker", FakeWorker)
  stubGlobal("AudioContext", FakeAudio)
  stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => paint.push(callback))
  stubGlobal("cancelAnimationFrame", () => (paint = []))
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  unstubAllGlobals()
})

/** A player showing its first picture. */
const ready = (over: Parameters<typeof open>[0] = {}) => {
  const made = start()
  made.worker.say(open(over))
  made.worker.say(chunk(0, 8))
  return made
}

describe("createVideoPlayer", () => {
  it("opens the file, shows the first picture and waits", () => {
    const { worker } = ready()
    expect(worker.sent[0]).toMatchObject({ op: "open" })
    expect(worker.sent[1]).toEqual({ op: "pull", gen: 0, seek: undefined, frames: 8, audioUntil: 1.5, time: 0 })
    expect(drawn).toEqual([0])
    expect(last()).toEqual({ status: "ready", playing: false, time: 0, duration: 2 })
    expect(contexts).toHaveLength(0)
  })

  it("plays on the sound's clock, drops late pictures, pauses and ends", async () => {
    const { player, worker } = ready()
    player.play()
    player.play()
    await settle()
    const [context] = contexts
    expect(context.sources).toHaveLength(8)
    expect(context.sources[0].started).toEqual([100, 0])

    pass(0.45)
    expect(drawn).toEqual([0, 0.5])
    expect(last().playing).toBe(true)
    expect(last().time).toBeCloseTo(0.45)

    player.pause()
    player.pause()
    expect(context.sources.slice(4).every(s => s.stopped)).toBe(true)
    pass(1)
    expect(last().playing).toBe(false)
    expect(last().time).toBeCloseTo(0.45)

    player.play()
    await settle()
    worker.say(chunk(0.8, 12, 0, true))
    context.sources.at(-1)!.onended!()
    for (let i = 0; i < 25; i++) pass(0.1)
    expect(last()).toEqual({ status: "ready", playing: false, time: 2, duration: 2 })
    expect(drawn.at(-1)).toBe(1.9)
    expect(openFrames).toBe(0)

    // Play after the end starts over.
    player.play()
    await settle()
    expect(pulls(worker).at(-1)).toMatchObject({ seek: 0, gen: 1 })
    worker.say(chunk(0, 8, 1))
    expect(last()).toMatchObject({ playing: true, time: 0 })
  })

  it("seeks, throwing away what was asked before", () => {
    const { player, worker } = ready()
    pass(0)
    player.seek(5)
    player.seek(1.2)
    expect(last()).toMatchObject({ time: 1.2 })
    expect(openFrames).toBe(0)
    const asked = pulls(worker).length
    worker.say(chunk(0.8, 4)) // answer of the old place
    expect(openFrames).toBe(0)
    expect(pulls(worker)).toHaveLength(asked + 1)
    expect(pulls(worker).at(-1)).toMatchObject({ gen: 2, seek: 1.2 })
    worker.say(chunk(1.2, 8, 2))
    expect(drawn.at(-1)).toBe(1.2)
    player.seek(-3)
    expect(last().time).toBe(0)
  })

  it("draws at half size when fields are to be blended", () => {
    const { worker } = start()
    worker.say(open())
    worker.say({ type: "chunk", gen: 0, frames: [frame(0)], sounds: [], end: false, blend: true })
    expect([canvas.width, canvas.height]).toEqual([320, 180])
    worker.say({ type: "chunk", gen: 0, frames: [], sounds: [sound(0)], end: false, blend: true })
    pass(0)
    worker.say({ type: "chunk", gen: 0, frames: [frame(0.1)], sounds: [], end: false, blend: false })
  })

  it("steps one picture forward and back, pausing first", async () => {
    const { player, worker } = start()
    player.step(1) // not ready yet
    worker.say(open())
    worker.say(chunk(0, 8))
    player.play()
    await settle()
    player.step(1)
    expect(last()).toMatchObject({ playing: false, time: 0.1 })
    expect(drawn.at(-1)).toBe(0.1)
    player.step(1)
    expect(drawn.at(-1)).toBe(0.2)
    player.step(-1)
    expect(last().time).toBeCloseTo(0.1)
    worker.say(chunk(0.8, 4)) // answers what was asked before the step
    expect(pulls(worker).at(-1)!.seek).toBeCloseTo(0.1)
    worker.say(chunk(0.1, 8, 1))
    expect(drawn.at(-1)).toBeCloseTo(0.1)
  })

  it("steps forward by seeking when nothing is decoded ahead", () => {
    const { player, worker } = start()
    worker.say(open())
    worker.say(chunk(0, 1, 0, true))
    player.step(1)
    expect(pulls(worker).at(-1)!.seek).toBeCloseTo(0.1)
  })

  it("holds the clock after a seek until the pictures are there", async () => {
    const { player, worker } = ready()
    player.play()
    await settle()
    player.seek(1)
    pass(0.5)
    expect(last().time).toBe(1)
    worker.say(chunk(0.8, 4))
    worker.say(chunk(1, 8, 1))
    pass(0.3)
    expect(last().time).toBeCloseTo(1.3)
  })

  it("asks again with the next frame when nothing came", () => {
    const { worker } = start()
    worker.say(open())
    worker.say({ type: "chunk", gen: 0, frames: [], sounds: [], end: false, blend: false })
    expect(pulls(worker)).toHaveLength(1)
    pass(0)
    expect(pulls(worker)).toHaveLength(2)
  })

  it("waits for a picture before it says ready", () => {
    const { worker } = start()
    worker.say(open({ fps: 0 }))
    worker.say({ type: "chunk", gen: 0, frames: [], sounds: [sound(0)], end: false, blend: false })
    expect(states).toEqual([])
    expect(pulls(worker)).toHaveLength(2)
  })

  it("plays without sound on the computer's clock", async () => {
    const { player, worker } = start()
    worker.say(open({ hasSound: false, duration: 0 }))
    worker.say({ type: "chunk", gen: 0, frames: [frame(0), frame(0.5)], sounds: [], end: false, blend: false })
    player.play()
    await settle()
    pass(0.6)
    expect(contexts).toHaveLength(0)
    expect(drawn).toEqual([0, 0.5])
    expect(last()).toMatchObject({ time: 0.6, duration: 0 })
    player.seek(30)
    expect(last().time).toBe(30)
  })

  it("plays sound only, also when the output refuses to start", async () => {
    resumeFails = true
    const { player, worker } = start()
    player.play() // not ready yet
    player.seek(1)
    worker.say(open({ shape: null }))
    worker.say({ type: "chunk", gen: 0, frames: [], sounds: [sound(0)], end: false, blend: false })
    expect(pulls(worker)[0]).toMatchObject({ frames: 0 })
    player.setVolume(0.25)
    player.play()
    await settle()
    expect(contexts[0].gain.value).toBe(0.25)
    player.setVolume(7)
    expect(contexts[0].gain.value).toBe(1)
    pass(0.3)
    expect(last().time).toBe(0.3)
  })

  it("skips the part of a sound that is already past", async () => {
    const { player, worker } = ready()
    player.play()
    await settle()
    pass(0.55)
    worker.say({ type: "chunk", gen: 0, frames: [], sounds: [sound(0.5), sound(0.1)], end: false, blend: false })
    // The one that is over is not even made.
    const late = contexts[0].sources.at(-1)!
    expect(late.started![1]).toBeCloseTo(0.05)
  })

  it.each(["failed", "error", "silence"] as const)("fails and lets everything go on %s", how => {
    const { player, worker } = start()
    if (how === "failed") worker.say({ type: "failed" })
    else if (how === "error") worker.onerror!()
    else vi.advanceTimersByTime(30_000)
    expect(last()).toMatchObject({ status: "failed", playing: false })
    expect(worker.terminated).toBe(true)
    player.close()
  })

  it("does not fail while the worker answers", () => {
    ready()
    vi.advanceTimersByTime(60_000)
    expect(last().status).toBe("ready")
  })

  it("says why it failed: the codec nothing here decodes, or a damaged file", () => {
    start().worker.say({ type: "failed", codec: "hevc" })
    expect(last()).toMatchObject({ status: "failed", reason: "unsupported", codec: "hevc" })
    start().worker.say({ type: "failed" })
    expect(last()).toMatchObject({ status: "failed", reason: "damaged" })
  })

  it("plays without a sound this device cannot decode, and says which", () => {
    ready({ hasSound: false, soundUnsupported: "aac" })
    expect(last()).toMatchObject({ status: "ready", soundUnsupported: "aac" })
    const late = ready()
    late.worker.say({
      type: "chunk",
      gen: 0,
      frames: [frame(0.8)],
      sounds: [],
      end: false,
      blend: false,
      soundUnsupported: "aac"
    })
    expect(last()).toMatchObject({ soundUnsupported: "aac" })
  })

  it("releases the worker, the pictures and the sound output when closed", async () => {
    const { player, worker } = ready()
    player.play()
    await settle()
    player.close()
    expect(worker.terminated).toBe(true)
    expect(contexts[0].state).toBe("closed")
    expect(contexts[0].sources.every(s => s.stopped)).toBe(true)
    expect(openFrames).toBe(0)
  })

  it("fails where workers cannot start", async () => {
    stubGlobal(
      "Worker",
      class {
        constructor() {
          throw new Error("blocked")
        }
      }
    )
    createVideoPlayer(new File(["x"], "a.avi"), canvas, state => states.push(state))
    await settle()
    expect(last().status).toBe("failed")
  })
})
