import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test"
import { stubGlobal, unstubAllGlobals } from "@/test/globals"

import { revokeAllPhotoUrls } from "../../../utils/photo-url.utils"
import { requestThumbUrl, revokeAllThumbUrls, thumbUrl, useThumbUrl } from "../../../utils/thumb-url.utils"
import type { PhotoFile } from "@/core/project"

const photo = (name: string, category = "standard") =>
  ({ key: name, file: new File([], name), format: { category, previewable: true } }) as unknown as PhotoFile

interface Job {
  file: File
  opts: unknown
  bitmap: { width: number; height: number; close: ReturnType<typeof vi.fn> }
  ok: () => void
  fail: () => void
}
let jobs: Job[] = []
let auto = false // true: a decode settles at once
let canvasFails = false
let n = 0
const create = vi.fn(() => `blob:${n++}`)
const revoke = vi.fn()
const convertToBlob = vi.fn(async (_opts: unknown) => {
  if (canvasFails) throw new Error("canvas")
  return new Blob(["x"])
})

class FakeOffscreen {
  getContext = () => ({ drawImage: () => {} })
  convertToBlob = convertToBlob
}

const tick = () => act(() => new Promise<void>(r => setTimeout(r, 0)))
/** Settles the oldest decode that is waiting. */
const settle = async (i = 0, how: "ok" | "fail" = "ok") => {
  const [job] = jobs.splice(i, 1)
  job![how]()
  await tick()
  return job!
}

beforeEach(() => {
  jobs = []
  auto = false
  canvasFails = false
  stubGlobal("URL", Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }))
  stubGlobal("OffscreenCanvas", FakeOffscreen)
  stubGlobal(
    "createImageBitmap",
    vi.fn(
      (file: File, opts: unknown) =>
        new Promise((resolve, reject) => {
          const bitmap = { width: 480, height: 320, close: vi.fn() }
          const job: Job = {
            file,
            opts,
            bitmap,
            ok: () => resolve(bitmap),
            fail: () => reject(new Error("decode"))
          }
          if (auto) resolve(bitmap)
          else jobs.push(job)
        })
    )
  )
})

afterEach(async () => {
  for (const job of jobs.splice(0)) job.ok()
  await tick()
  revokeAllThumbUrls()
  revokeAllPhotoUrls()
  unstubAllGlobals()
  create.mockClear()
  revoke.mockClear()
  convertToBlob.mockClear()
})

describe("thumbUrl and requestThumbUrl (small thumbnails)", () => {
  it("thumbUrl only looks: it never queues a thumbnail, and shows one once it is made", async () => {
    const p = photo("peek.jpg")
    expect(thumbUrl(p)).toBeNull()
    expect(jobs).toHaveLength(0)
    requestThumbUrl(p)
    await settle()
    expect(thumbUrl(p)).toStartWith("blob:")
  })

  it("does nothing while disabled (the filmstrip shows the viewer's URL)", () => {
    const p = photo("off.jpg")
    const r = renderHook(() => useThumbUrl(p, false))
    expect(r.result.current).toBeNull()
    expect(jobs).toHaveLength(0)
  })

  it("is null while queued, then the cached JPEG URL; the bitmap is decoded downscaled and closed", async () => {
    const p = photo("a.jpg")
    expect(requestThumbUrl(p)).toBeNull()
    expect(requestThumbUrl(p)).toBeNull() // asking again queues nothing new
    expect(jobs).toHaveLength(1)
    expect(jobs[0]!.opts).toEqual({ resizeWidth: 480, resizeQuality: "medium" })
    const job = await settle()
    expect(convertToBlob).toHaveBeenCalledWith({ type: "image/jpeg", quality: 0.7 })
    expect(job.bitmap.close).toHaveBeenCalledTimes(1)
    const url = requestThumbUrl(p)
    expect(url).toStartWith("blob:")
    expect(requestThumbUrl(p)).toBe(url)
    expect(jobs).toHaveLength(0)
  })

  it("draws on a canvas element where OffscreenCanvas is missing", async () => {
    stubGlobal("OffscreenCanvas", undefined)
    const toBlob = vi.fn((cb: (b: Blob | null) => void, ..._rest: unknown[]) => cb(new Blob(["x"])))
    const spy = vi
      .spyOn(document, "createElement")
      .mockImplementation((() => ({ getContext: () => ({ drawImage: () => {} }), toBlob })) as never)
    try {
      const p = photo("a.jpg")
      requestThumbUrl(p)
      await settle()
      expect(requestThumbUrl(p)).toStartWith("blob:")
      expect(toBlob.mock.calls[0]!.slice(1)).toEqual(["image/jpeg", 0.7])

      toBlob.mockImplementation(cb => cb(null)) // no image: a failure
      const q = photo("b.jpg")
      requestThumbUrl(q)
      const job = await settle()
      expect(job.bitmap.close).toHaveBeenCalled()
      expect(requestThumbUrl(q)).toBeNull()
      expect(jobs).toHaveLength(0) // failed, not retried
    } finally {
      spy.mockRestore()
    }
  })

  it("runs 2 jobs at a time, the newest request first", async () => {
    const ps = [0, 1, 2, 3].map(i => photo(`p${i}.jpg`))
    ps.forEach(requestThumbUrl)
    expect(jobs.map(j => j.file.name)).toEqual(["p0.jpg", "p1.jpg"])
    await settle(0)
    expect(jobs.map(j => j.file.name)).toEqual(["p1.jpg", "p3.jpg"])
    await settle(1)
    expect(jobs.map(j => j.file.name)).toEqual(["p1.jpg", "p2.jpg"])
  })

  it("keeps at most 800 thumbnails and revokes the oldest", async () => {
    auto = true
    const ps = Array.from({ length: 801 }, (_, i) => photo(`p${i}.jpg`))
    ps.forEach(requestThumbUrl)
    await tick()
    expect(revoke).toHaveBeenCalledTimes(1)
    expect(requestThumbUrl(ps[800]!)).toStartWith("blob:")
    expect(requestThumbUrl(ps[0]!)).toBeNull() // gone, queued again
  })

  it("reading a thumbnail makes it the most recent", async () => {
    auto = true
    const ps = Array.from({ length: 800 }, (_, i) => photo(`p${i}.jpg`))
    ps.forEach(requestThumbUrl)
    await tick()
    const first = requestThumbUrl(ps[0]!) // refreshed: p1 is now the oldest
    requestThumbUrl(photo("extra.jpg"))
    await tick()
    expect(requestThumbUrl(ps[0]!)).toBe(first)
    expect(revoke).toHaveBeenCalledTimes(1)
  })

  it("revokeAllThumbUrls revokes the cache, drops the queue and ignores jobs that were running", async () => {
    const ps = [0, 1, 2, 3].map(i => photo(`p${i}.jpg`))
    ps.forEach(requestThumbUrl)
    await settle(0) // p0 made; p1 and p3 run, p2 waits
    expect(revoke).not.toHaveBeenCalled()
    revokeAllThumbUrls()
    expect(revoke).toHaveBeenCalledTimes(1) // p0
    await settle(0) // p1 ends after the reset: its URL is revoked at once
    await settle(0, "fail") // p3 fails after the reset: not remembered
    expect(revoke).toHaveBeenCalledTimes(2)
    expect(jobs).toHaveLength(0) // p2 never started
    expect(requestThumbUrl(ps[3]!)).toBeNull()
    expect(jobs).toHaveLength(1) // asked again
  })
})

describe("useThumbUrl", () => {
  it("is null while pending, then the thumbnail; only a ready photo's hook updates", async () => {
    const a = photo("a.jpg")
    const b = photo("b.jpg")
    const ra = renderHook(() => useThumbUrl(a))
    const rb = renderHook(() => useThumbUrl(b))
    expect(ra.result.current).toBeNull()
    await settle(0)
    expect(ra.result.current).toStartWith("blob:")
    expect(rb.result.current).toBeNull()
    expect(create).toHaveBeenCalledTimes(1)
  })

  it("an unmount cancels a job that has not started, and one still wanted keeps its job", async () => {
    const run = [photo("r0.jpg"), photo("r1.jpg")]
    run.forEach(requestThumbUrl) // both slots busy
    const w = photo("w.jpg")
    const x = photo("x.jpg")
    const pinnedPhoto = photo("pin.jpg")
    const first = renderHook(() => useThumbUrl(w))
    const second = renderHook(() => useThumbUrl(w))
    const gone = renderHook(() => useThumbUrl(x))
    requestThumbUrl(pinnedPhoto)
    const pin = renderHook(() => useThumbUrl(pinnedPhoto))
    gone.unmount() // x never starts
    first.unmount() // w is still wanted by the second hook
    pin.unmount() // asked by `thumbUrl` as well: stays
    const running = renderHook(() => useThumbUrl(run[0]!))
    running.unmount() // already running: nothing to cancel
    for (const job of jobs.splice(0)) job.ok()
    await tick()
    auto = true
    await tick()
    second.unmount()
    expect(jobs.map(j => j.file.name)).toEqual(expect.not.arrayContaining(["x.jpg"]))
    const asked = (createImageBitmap as unknown as ReturnType<typeof vi.fn>).mock.calls.map(
      c => (c[0] as File).name
    )
    expect(asked).toContain("w.jpg")
    expect(asked).toContain("pin.jpg")
    expect(asked).not.toContain("x.jpg")
  })

  it("falls back to the full photo URL where it cannot make one, and remembers a failure", async () => {
    const svg = photo("a.svg", "vector")
    expect(renderHook(() => useThumbUrl(svg)).result.current).toStartWith("blob:")
    expect(jobs).toHaveLength(0)

    const bad = photo("bad.jpg")
    const r = renderHook(() => useThumbUrl(bad))
    expect(r.result.current).toBeNull()
    await settle(0, "fail")
    expect(r.result.current).toStartWith("blob:") // the cell's own fallback URL
    r.unmount()
    renderHook(() => useThumbUrl(bad))
    expect(jobs).toHaveLength(0) // no retry loop
    expect(requestThumbUrl(bad)).toBeNull()
  })

  it("keeps the fallback URLs apart from the viewer's, caps them at 400, and revokes them with everything else", () => {
    const first = photo("first.svg", "vector")
    const url = renderHook(() => useThumbUrl(first)).result.current
    expect(renderHook(() => useThumbUrl(first)).result.current).toBe(url) // the same File keeps its URL
    revoke.mockClear()
    for (let i = 0; i < 400; i++) renderHook(() => useThumbUrl(photo(`v${i}.svg`, "vector")))
    expect(revoke).toHaveBeenCalledWith(url) // 401 files: the oldest one went
    revoke.mockClear()
    revokeAllThumbUrls()
    expect(revoke).toHaveBeenCalledTimes(400)
  })

  it("gives nothing for a photo the browser cannot preview", () => {
    const odd = {
      ...photo("odd.xyz", "other"),
      format: { category: "other", previewable: false }
    } as unknown as PhotoFile
    expect(renderHook(() => useThumbUrl(odd)).result.current).toBeNull()
  })

  it("closes the bitmap and falls back when the canvas step throws", async () => {
    canvasFails = true
    const p = photo("a.jpg")
    const r = renderHook(() => useThumbUrl(p))
    const job = await settle()
    expect(job.bitmap.close).toHaveBeenCalledTimes(1)
    expect(r.result.current).toStartWith("blob:")
    expect(create).toHaveBeenCalledTimes(1) // only the fallback URL
  })

  it("uses the full photo where createImageBitmap does not exist, but never for video or RAW", () => {
    stubGlobal("createImageBitmap", undefined)
    const p = photo("a.jpg")
    expect(renderHook(() => useThumbUrl(p)).result.current).toStartWith("blob:")
    expect(renderHook(() => useThumbUrl(photo("c.mp4", "video"))).result.current).toBeNull()
    expect(renderHook(() => useThumbUrl(photo("c.cr3", "raw"))).result.current).toBeNull()
    expect(requestThumbUrl(p)).toBeNull()
  })
})
