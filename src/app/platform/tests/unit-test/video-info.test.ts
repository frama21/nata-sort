import { afterEach, describe, expect, it, spyOn, vi } from "bun:test"

import { stubGlobal, unstubAllGlobals } from "@/test/globals"
import { engineThumbnail, IDLE_MS, videoInfo } from "../../video-info"

/** Answers by the file's name. */
let made = 0
let ended = 0

class FakeWorker {
  constructor() {
    made++
  }
  onmessage: ((event: { data: unknown }) => void) | null = null
  onerror: (() => void) | null = null
  terminate() {
    ended++
  }
  postMessage({ op, file }: { op: string; file: File }) {
    queueMicrotask(() => {
      if (file.name === "crash") return this.onerror!()
      const good = file.name === "good"
      const facts = good ? { duration: 1 } : null
      const blob = good ? new Blob(["x"]) : null
      this.onmessage!({ data: op === "info" ? { facts } : { blob } })
    })
  }
}

afterEach(() => {
  vi.restoreAllMocks()
  unstubAllGlobals()
})

const file = (name: string) => new File(["x"], name)

describe("video info and thumbnails", () => {
  it("answers what the worker found, or null", async () => {
    stubGlobal("Worker", FakeWorker)
    spyOn(URL, "createObjectURL").mockReturnValue("blob:t")
    expect(await videoInfo(file("good"))).toEqual({ duration: 1 } as never)
    expect(await engineThumbnail(file("good"))).toBe("blob:t")
    expect(await videoInfo(file("bad"))).toBeNull()
    expect(await engineThumbnail(file("bad"))).toBeNull()
    expect(await videoInfo(file("crash"))).toBeNull()
    expect(await engineThumbnail(file("crash"))).toBeNull()
  })

  it("ends its workers when there is nothing left to read, and starts again when asked", async () => {
    stubGlobal("Worker", FakeWorker)
    vi.useFakeTimers()
    await videoInfo(file("good"))
    vi.advanceTimersByTime(IDLE_MS)
    const before = made
    expect(ended).toBeGreaterThan(0)
    await videoInfo(file("good"))
    expect(made).toBe(before + 1)
    vi.useRealTimers()
  })
})
