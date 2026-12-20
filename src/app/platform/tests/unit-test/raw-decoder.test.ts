import { beforeAll, beforeEach, describe, expect, it, mock, vi } from "bun:test"
import { stubGlobal } from "@/test/globals"
import { advanceTimers } from "@/test/wait"
import { rawFile, stubCanvas, stubImageBitmap, stubObjectUrls, stubOffscreenCanvas } from "./media-fakes"

/** What the next fake LibRaw instance does; each test sets the parts it cares about. */
interface Plan {
  open?: () => Promise<unknown>
  thumbnailData?: () => Promise<unknown>
  metadata?: () => Promise<unknown>
  imageData?: () => Promise<unknown>
  worker?: { terminate?: () => void; onmessage?: unknown; onerror?: unknown } | null
}

let plan: Plan = {}
const instances: FakeLibRaw[] = []

class FakeLibRaw {
  worker: Plan["worker"]
  waitForWorker: unknown = false
  constructor() {
    this.worker = plan.worker === undefined ? { terminate: () => {} } : plan.worker
    instances.push(this)
  }
  open = () => (plan.open ?? (async () => undefined))()
  thumbnailData = () => (plan.thumbnailData ?? (async () => null))()
  metadata = () => (plan.metadata ?? (async () => ({ width: 0, height: 0 })))()
  imageData = () => (plan.imageData ?? (async () => null))()
}

type Decoder = typeof import("../../raw-decoder")
let decoder: Decoder

beforeAll(async () => {
  mock.module("libraw-wasm", () => ({ default: FakeLibRaw }))
  decoder = await import("../../raw-decoder")
})

beforeEach(() => {
  plan = {}
  instances.length = 0
})

/** A file with no embedded JPEG, so the decode goes straight to libraw. */
const plainRaw = () => new File([new Uint8Array([1, 2, 3, 4, 5])], "plain.nef")
/** Lets pending file reads finish so the decode has armed its timeout. */
const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise(resolve => setImmediate(resolve))
}
/** The URL of a full decode (embedded preview first, libraw when it is not sharp), or null. */
const fullUrl = async (file: File) => (await decoder.decodeRawImage(file, { full: true }))?.url ?? null
type WorkerHandlers = { onmessage: (event: unknown) => void; onerror: (event: unknown) => void }
const rgb = (pixels: number[]) => new Uint8Array(pixels)

describe("getRawDimensions", () => {
  it("reads the size of the largest embedded JPEG that decodes", async () => {
    stubImageBitmap()
    const file = rawFile([
      { width: 100, height: 100, size: 10 },
      { width: 600, height: 400, size: 40 },
      { width: 300, height: 200, size: 20, broken: true },
      { width: 200, height: 100, size: 30 }
    ])
    expect(await decoder.getRawDimensions(file)).toEqual({ width: 600, height: 400 })
  })

  it("keeps the first JPEG when a later one is not bigger", async () => {
    stubImageBitmap()
    const file = rawFile([
      { width: 500, height: 500, size: 40 },
      { width: 100, height: 100, size: 20 }
    ])
    expect(await decoder.getRawDimensions(file)).toEqual({ width: 500, height: 500 })
  })

  it("replaces a smaller early decode with a bigger later one", async () => {
    stubImageBitmap()
    const file = rawFile([
      { width: 100, height: 100, size: 40 },
      { width: 500, height: 500, size: 20 }
    ])
    expect(await decoder.getRawDimensions(file)).toEqual({ width: 500, height: 500 })
  })

  it("is null without a JPEG marker, without createImageBitmap or when nothing decodes", async () => {
    stubImageBitmap()
    expect(await decoder.getRawDimensions(plainRaw())).toBeNull()
    expect(await decoder.getRawDimensions(rawFile([{ width: 100, height: 100, broken: true }]))).toBeNull()
    stubGlobal("createImageBitmap", undefined)
    expect(await decoder.getRawDimensions(rawFile([{ width: 100, height: 100 }]))).toBeNull()
  })

  it("is null when the file cannot be read", async () => {
    stubImageBitmap()
    const broken = { arrayBuffer: () => Promise.reject(new Error("io")) } as unknown as File
    expect(await decoder.getRawDimensions(broken)).toBeNull()
  })

  describe("by JPEG header", () => {
    it("takes the size from the header of the biggest candidate and decodes it only tiny", async () => {
      const bitmaps = stubImageBitmap()
      const file = rawFile([
        { width: 160, height: 120, sof: true, size: 100 },
        { width: 0, height: 0, sof: "none", size: 20000 },
        { width: 5184, height: 3456, sof: true, size: 5000 }
      ])
      expect(await decoder.getRawDimensions(file)).toEqual({ width: 5184, height: 3456 })
      expect(bitmaps.options).toEqual([{ resizeWidth: 32, resizeQuality: "low" }])
      expect(bitmaps.closed()).toBe(1)
    })

    it("goes on to the next candidate when the biggest does not decode", async () => {
      stubImageBitmap()
      const file = rawFile([
        { width: 5184, height: 3456, sof: true, broken: true },
        { width: 1000, height: 700, sof: true }
      ])
      expect(await decoder.getRawDimensions(file)).toEqual({ width: 1000, height: 700 })
    })

    it("stands a portrait shot upright", async () => {
      stubImageBitmap()
      const file = rawFile([{ width: 5184, height: 3456, sof: true }], "a.cr2", 6)
      expect(await decoder.getRawDimensions(file)).toEqual({ width: 3456, height: 5184 })
    })

    it("decodes the biggest spans when no candidate with a header decodes", async () => {
      stubImageBitmap()
      const file = rawFile([
        { width: 5184, height: 3456, sof: true, broken: true },
        { width: 300, height: 200, size: 20 }
      ])
      expect(await decoder.getRawDimensions(file)).toEqual({ width: 300, height: 200 })
    })
  })
})

describe("decodeRawThumbnail", () => {
  it("re-encodes the widest embedded JPEG as a small data URL", async () => {
    stubImageBitmap()
    const canvases = stubCanvas()
    const file = rawFile([
      { width: 800, height: 600, size: 40 },
      { width: 200, height: 100, size: 20 }
    ])
    expect(await decoder.decodeRawThumbnail(file)).toMatch(/^data:image\/jpeg/)
    // scaled so the longest side is 512, quality 0.9
    expect(canvases.canvases[0]).toMatchObject({ width: 512, height: 384, quality: 0.9 })
  })

  it("skips narrower previews and closes their bitmaps", async () => {
    const bitmaps = stubImageBitmap()
    stubCanvas()
    const file = rawFile([
      { width: 800, height: 600, size: 40 },
      { width: 200, height: 100, size: 20 }
    ])
    await decoder.decodeRawThumbnail(file)
    expect(bitmaps.closed()).toBe(2)
  })

  it("is null when no preview can be encoded", async () => {
    stubImageBitmap()
    stubCanvas({ context: "none" })
    expect(await decoder.decodeRawThumbnail(rawFile([{ width: 800, height: 600 }]))).toBeNull()
    expect(await decoder.decodeRawThumbnail(plainRaw())).toBeNull()
  })

  it("skips a preview that does not decode and keeps the one that does", async () => {
    stubImageBitmap()
    stubCanvas()
    const file = rawFile([
      { width: 800, height: 600, size: 40, broken: true },
      { width: 200, height: 100, size: 20 }
    ])
    expect(await decoder.decodeRawThumbnail(file)).toBe("data:image/jpeg;canvas-1")
  })

  it("is null when drawing throws or the file cannot be read", async () => {
    stubImageBitmap()
    stubCanvas({ context: "throws" })
    expect(await decoder.decodeRawThumbnail(rawFile([{ width: 800, height: 600 }]))).toBeNull()
    const broken = { arrayBuffer: () => Promise.reject(new Error("io")) } as unknown as File
    expect(await decoder.decodeRawThumbnail(broken)).toBeNull()
  })

  it("trusts the biggest JPEG when the browser cannot validate images", async () => {
    stubGlobal("createImageBitmap", undefined)
    const urls = stubObjectUrls()
    const url = await decoder.decodeRawThumbnail(rawFile([{ width: 100, height: 100, size: 20 }]))
    expect(url).toBe("blob:fake-1")
    expect(urls.created[0].type).toBe("image/jpeg")
  })
})

describe("decodeRawImage", () => {
  it("returns a sharp embedded preview without touching libraw", async () => {
    stubImageBitmap()
    stubCanvas()
    const result = await decoder.decodeRawImage(rawFile([{ width: 1600, height: 1000 }]))
    expect(result?.url).toMatch(/^data:image\/jpeg/)
    expect(result?.sharp).toBe(true)
    expect(instances).toHaveLength(0)
  })

  it("scales a big preview down to 2048 px", async () => {
    stubImageBitmap()
    const canvases = stubCanvas()
    await decoder.decodeRawImage(rawFile([{ width: 4000, height: 3000 }]))
    expect(canvases.canvases[0]).toMatchObject({ width: 2048, height: 1536 })
  })

  it("by default returns a small embedded preview as not sharp, without libraw", async () => {
    stubImageBitmap()
    stubCanvas()
    const result = await decoder.decodeRawImage(rawFile([{ width: 200, height: 100 }]))
    expect(result).toEqual({ url: "data:image/jpeg;canvas-1", sharp: false })
    expect(instances).toHaveLength(0)
  })

  it("by default is null, and never starts libraw, for a RAW without an embedded preview", async () => {
    expect(await decoder.decodeRawImage(plainRaw())).toBeNull()
    expect(instances).toHaveLength(0)
  })

  it("with full, prefers the libraw result over a small embedded preview and frees the preview", async () => {
    stubImageBitmap()
    stubCanvas()
    const urls = stubObjectUrls()
    plan.thumbnailData = async () => ({ format: "jpeg", data: rgb([0xff, 0xd8, 1, 2]) })
    const result = await decoder.decodeRawImage(rawFile([{ width: 200, height: 100 }]), { full: true })
    expect(result).toEqual({ url: "blob:fake-1", sharp: true })
    expect(urls.revoked).toEqual(["data:image/jpeg;canvas-1"])
  })

  it("with full, decodes with libraw even when the embedded preview is sharp", async () => {
    stubImageBitmap()
    stubCanvas()
    const urls = stubObjectUrls()
    plan.thumbnailData = async () => ({ format: "jpeg", data: rgb([0xff, 0xd8, 1, 2]) })
    const result = await decoder.decodeRawImage(rawFile([{ width: 1600, height: 1000 }]), { full: true })
    expect(result).toEqual({ url: "blob:fake-1", sharp: true })
    expect(urls.revoked).toEqual(["data:image/jpeg;canvas-1"])
  })

  it("with full, keeps a sharp embedded preview when libraw yields nothing", async () => {
    stubImageBitmap()
    stubCanvas()
    plan.open = () => Promise.reject(new Error("bad raw"))
    const result = await decoder.decodeRawImage(rawFile([{ width: 1600, height: 1000 }]), { full: true })
    expect(result).toEqual({ url: "data:image/jpeg;canvas-1", sharp: true })
  })

  it("with full, falls back to the small embedded preview when libraw yields nothing", async () => {
    stubImageBitmap()
    stubCanvas()
    plan.open = () => Promise.reject(new Error("bad raw"))
    expect(await decoder.decodeRawImage(rawFile([{ width: 200, height: 100 }]), { full: true })).toEqual({
      url: "data:image/jpeg;canvas-1",
      sharp: false
    })
  })

  it("with full, skips libraw for a file over 80 MB", async () => {
    stubImageBitmap()
    stubCanvas()
    const huge = rawFile([{ width: 200, height: 100 }])
    Object.defineProperty(huge, "size", { value: 90 * 1024 * 1024 })
    expect(await decoder.decodeRawImage(huge, { full: true })).toEqual({
      url: "data:image/jpeg;canvas-1",
      sharp: false
    })
    expect(instances).toHaveLength(0)
  })

  it("is null when neither source works", async () => {
    stubImageBitmap()
    plan.open = () => Promise.reject(new Error("bad raw"))
    expect(await fullUrl(plainRaw())).toBeNull()
  })

  it("is null when something unexpected throws", async () => {
    const file = { arrayBuffer: async () => new ArrayBuffer(0) } as unknown as File
    Object.defineProperty(file, "size", {
      get: () => {
        throw new Error("boom")
      }
    })
    expect(await decoder.decodeRawImage(file, { full: true })).toBeNull()
  })
})

describe("libraw decode", () => {
  it("opens the file with the quality-first options and shows its embedded thumbnail", async () => {
    const urls = stubObjectUrls()
    const opened: unknown[] = []
    plan.open = async () => void opened.push(1)
    plan.thumbnailData = async () => ({ format: "jpeg", data: rgb([9, 9, 9]) })
    expect(await fullUrl(plainRaw())).toBe("blob:fake-1")
    expect(opened).toHaveLength(1)
    expect(urls.created[0].type).toBe("image/jpeg")
  })

  it("recognises a JPEG thumbnail by its marker when the format says otherwise", async () => {
    stubObjectUrls()
    plan.thumbnailData = async () => ({ format: "bitmap", data: rgb([0xff, 0xd8, 0, 0]) })
    expect(await fullUrl(plainRaw())).toBe("blob:fake-1")
  })

  it("converts a bitmap thumbnail to a data URL", async () => {
    const canvases = stubCanvas()
    plan.thumbnailData = async () => ({ format: "bitmap", width: 1, height: 2, data: rgb([1, 2, 3, 4, 5, 6]) })
    expect(await fullUrl(plainRaw())).toMatch(/^data:image\/jpeg/)
    expect(Array.from(canvases.canvases[0].pixels!)).toEqual([1, 2, 3, 255, 4, 5, 6, 255])
    expect(canvases.canvases[0].quality).toBe(0.92)
  })

  it.each([
    ["no thumbnail", async () => null],
    ["no data", async () => ({ format: "jpeg" })],
    ["data that is not bytes", async () => ({ format: "jpeg", data: [1, 2, 3] })],
    ["empty data", async () => ({ format: "jpeg", data: rgb([]) })],
    [
      "a failing read",
      async () => {
        throw new Error("no thumb")
      }
    ]
  ])("falls through to the sensor decode with %s", async (_, thumbnailData) => {
    stubCanvas()
    plan.thumbnailData = thumbnailData
    plan.imageData = async () => ({ width: 1, height: 1, data: rgb([10, 20, 30]) })
    expect(await fullUrl(plainRaw())).toMatch(/^data:image\/jpeg/)
  })

  it("decodes the sensor data in RGB, RGBA and grayscale", async () => {
    const canvases = stubCanvas()
    plan.imageData = async () => ({ width: 2, height: 1, data: rgb([1, 2, 3, 4, 5, 6]) })
    await fullUrl(plainRaw())
    plan.imageData = async () => ({ width: 1, height: 1, data: rgb([1, 2, 3, 77]) })
    await fullUrl(plainRaw())
    plan.imageData = async () => ({ width: 2, height: 1, data: rgb([8, 9]) })
    await fullUrl(plainRaw())
    expect(Array.from(canvases.canvases[0].pixels!)).toEqual([1, 2, 3, 255, 4, 5, 6, 255])
    expect(Array.from(canvases.canvases[1].pixels!)).toEqual([1, 2, 3, 77])
    expect(Array.from(canvases.canvases[2].pixels!)).toEqual([8, 8, 8, 255, 9, 9, 9, 255])
  })

  it("takes the size from the metadata when the image data has none", async () => {
    const canvases = stubCanvas()
    plan.metadata = async () => ({ width: 1, height: 1 })
    plan.imageData = async () => ({ data: rgb([1, 2, 3]) })
    await fullUrl(plainRaw())
    expect(canvases.canvases[0]).toMatchObject({ width: 1, height: 1 })
  })

  it("survives a failing metadata read", async () => {
    stubCanvas()
    plan.metadata = () => Promise.reject(new Error("no meta"))
    plan.imageData = async () => ({ width: 1, height: 1, data: rgb([1, 2, 3]) })
    expect(await fullUrl(plainRaw())).toMatch(/^data:image\/jpeg/)
  })

  it.each([
    ["no image data", async () => null],
    ["no pixels", async () => ({ width: 1, height: 1 })],
    ["pixels that are not bytes", async () => ({ width: 1, height: 1, data: [1, 2, 3] })],
    ["empty pixels", async () => ({ width: 1, height: 1, data: rgb([]) })],
    ["an all-white image", async () => ({ width: 2, height: 2, data: rgb(new Array(12).fill(255)) })],
    ["unknown dimensions", async () => ({ data: rgb([1, 2, 3]) })],
    ["more than 4 channels", async () => ({ width: 1, height: 1, data: rgb([1, 2, 3, 4, 5, 6]) })]
  ])("gives up on %s", async (_, imageData) => {
    stubCanvas()
    plan.imageData = imageData
    expect(await fullUrl(plainRaw())).toBeNull()
  })

  it("gives up when the canvas has no 2D context or throws", async () => {
    plan.imageData = async () => ({ width: 1, height: 1, data: rgb([1, 2, 3]) })
    stubCanvas({ context: "none" })
    expect(await fullUrl(plainRaw())).toBeNull()
    vi.restoreAllMocks()
    stubCanvas({ context: "throws" })
    expect(await fullUrl(plainRaw())).toBeNull()
  })

  it("scans a huge all-white buffer by sampling", async () => {
    stubCanvas()
    plan.imageData = async () => ({ width: 100, height: 100, data: rgb(new Array(30000).fill(255)) })
    expect(await fullUrl(plainRaw())).toBeNull()
  })

  it("terminates the worker after every decode, also when terminate throws or is missing", async () => {
    let terminated = 0
    plan.worker = { terminate: () => void terminated++ }
    await fullUrl(plainRaw())
    expect(terminated).toBe(1)
    plan.worker = {
      terminate: () => {
        throw new Error("gone")
      }
    }
    expect(await fullUrl(plainRaw())).toBeNull()
    plan.worker = {}
    expect(await fullUrl(plainRaw())).toBeNull()
  })

  it("gives up after 20 seconds when the worker never answers", async () => {
    vi.useFakeTimers()
    try {
      plan.open = () => new Promise(() => {})
      const result = fullUrl(plainRaw())
      await settle()
      await advanceTimers(20_000)
      expect(await result).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it("gives up when the sensor decode times out after a successful open", async () => {
    vi.useFakeTimers()
    try {
      plan.imageData = () => new Promise(() => {})
      const result = fullUrl(plainRaw())
      await settle()
      await advanceTimers(20_000)
      expect(await result).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe("libraw worker patch", () => {
  /** Runs a decode whose `open` lets the test talk to the patched worker and settles with what it sends. */
  const talk = async (send: (worker: WorkerHandlers, raw: FakeLibRaw) => void) => {
    plan.open = () =>
      new Promise((resolve, reject) => {
        const raw = instances.at(-1)!
        raw.waitForWorker = { return: resolve, error: reject }
        send(raw.worker as unknown as WorkerHandlers, raw)
      })
    return fullUrl(plainRaw())
  }

  it("resolves the pending call with the worker output", async () => {
    plan.worker = { terminate: () => {} }
    plan.thumbnailData = async () => ({ format: "jpeg", data: rgb([1, 2]) })
    stubObjectUrls()
    const url = await talk(worker => worker.onmessage({ data: { out: 1 } }))
    expect(url).toBe("blob:fake-1")
  })

  it("rejects the pending call when the worker reports an error", async () => {
    expect(await talk(worker => worker.onmessage({ data: { error: "bad" } }))).toBeNull()
  })

  it("rejects the pending call on a worker error event, with or without a message", async () => {
    expect(await talk(worker => worker.onerror({ message: "crash" }))).toBeNull()
    expect(await talk(worker => worker.onerror({}))).toBeNull()
    expect(await talk(worker => worker.onerror(undefined))).toBeNull()
  })

  it("ignores worker messages when nothing is waiting", async () => {
    plan.open = async () => {
      const worker = instances.at(-1)!.worker as unknown as WorkerHandlers
      worker.onmessage({ data: { out: 1 } })
      worker.onerror({ message: "late" })
    }
    plan.thumbnailData = async () => ({ format: "jpeg", data: rgb([1, 2]) })
    stubObjectUrls()
    expect(await fullUrl(plainRaw())).toBe("blob:fake-1")
  })

  it("leaves an instance without a worker alone", async () => {
    plan.worker = null
    plan.thumbnailData = async () => ({ format: "jpeg", data: rgb([1, 2]) })
    stubObjectUrls()
    expect(await fullUrl(plainRaw())).toBe("blob:fake-1")
  })

  it("resolves with an undefined output when the message has no data", async () => {
    plan.thumbnailData = async () => ({ format: "jpeg", data: rgb([1, 2]) })
    stubObjectUrls()
    expect(await talk(worker => worker.onmessage({}))).toBe("blob:fake-1")
  })
})

describe("embedded preview by JPEG header", () => {
  const scaled = (side: number): ImageBitmapOptions => ({ resizeWidth: side, resizeQuality: "low" })

  it("decodes only the real preview: a bogus big candidate and the thumbnail are never decoded", async () => {
    const bitmaps = stubImageBitmap()
    const canvases = stubOffscreenCanvas()
    const urls = stubObjectUrls()
    const file = rawFile([
      { width: 160, height: 120, sof: true, size: 100 },
      { width: 0, height: 0, sof: "none", size: 20000 },
      { width: 5184, height: 3456, sof: true, size: 5000 }
    ])
    const result = await decoder.decodeRawImage(file)
    // the sharpness rule sees the ORIGINAL width, the URL is the re-encoded blob
    expect(result).toEqual({ url: "blob:fake-1", sharp: true })
    expect(bitmaps.options).toEqual([scaled(2048)])
    expect(bitmaps.sizes).toEqual([{ width: 2048, height: 1365 }])
    expect(canvases.canvases).toEqual([
      { width: 2048, height: 1365, options: { type: "image/jpeg", quality: 0.85 } }
    ])
    expect(urls.created).toHaveLength(1)
    expect(bitmaps.closed()).toBe(1)
  })

  it("ranks candidates by header width, not by span", async () => {
    const bitmaps = stubImageBitmap()
    stubOffscreenCanvas()
    stubObjectUrls()
    const file = rawFile([
      { width: 1000, height: 500, sof: true, size: 5000 },
      { width: 3000, height: 2000, sof: true, size: 50 }
    ])
    await decoder.decodeRawImage(file)
    expect(bitmaps.sizes[0]).toEqual({ width: 2048, height: 1365 })
  })

  it("breaks a width tie with the larger span", async () => {
    const bitmaps = stubImageBitmap()
    stubOffscreenCanvas()
    stubObjectUrls()
    const file = rawFile([
      { width: 3000, height: 1000, sof: true, size: 50 },
      { width: 3000, height: 2000, sof: true, size: 5000 }
    ])
    await decoder.decodeRawImage(file)
    expect(bitmaps.sizes[0]).toEqual({ width: 2048, height: 1365 })
  })

  it("falls through to the next candidate when the first does not decode, and stops at the first that does", async () => {
    const bitmaps = stubImageBitmap()
    stubOffscreenCanvas()
    stubObjectUrls()
    const file = rawFile([
      { width: 3000, height: 2000, sof: true, broken: true, size: 5000 },
      { width: 1000, height: 700, sof: true, size: 400 },
      { width: 600, height: 400, sof: true, size: 100 }
    ])
    expect(await decoder.decodeRawImage(file)).toEqual({ url: "blob:fake-1", sharp: true })
    expect(bitmaps.options).toEqual([scaled(2048), scaled(1000)])
    expect(bitmaps.closed()).toBe(1)
  })

  it("resizes by height for portrait frames and by width for landscape and square ones", async () => {
    const bitmaps = stubImageBitmap()
    stubOffscreenCanvas()
    stubObjectUrls()
    await decoder.decodeRawImage(rawFile([{ width: 2000, height: 3000, sof: true }]))
    await decoder.decodeRawImage(rawFile([{ width: 3000, height: 3000, sof: true }]))
    await decoder.decodeRawImage(rawFile([{ width: 3000, height: 2000, sof: true }]))
    expect(bitmaps.options).toEqual([{ resizeHeight: 2048, resizeQuality: "low" }, scaled(2048), scaled(2048)])
  })

  it("never upscales a small preview and uses the thumbnail size for RAW thumbnails", async () => {
    const bitmaps = stubImageBitmap()
    stubOffscreenCanvas()
    stubObjectUrls()
    expect(await decoder.decodeRawThumbnail(rawFile([{ width: 4000, height: 3000, sof: true }]))).toBe(
      "blob:fake-1"
    )
    expect(await decoder.decodeRawThumbnail(rawFile([{ width: 300, height: 200, sof: true }]))).toBe("blob:fake-2")
    expect(bitmaps.options).toEqual([scaled(512), scaled(300)])
  })

  it("closes the bitmap when there is no 2D context (and tries the next candidate), or encoding fails", async () => {
    const bitmaps = stubImageBitmap()
    stubOffscreenCanvas("none")
    const file = rawFile([
      { width: 3000, height: 2000, sof: true },
      { width: 1000, height: 700, sof: true }
    ])
    expect(await decoder.decodeRawThumbnail(file)).toBeNull()
    expect(bitmaps.sizes).toHaveLength(2)
    expect(bitmaps.closed()).toBe(2)

    class Failing {
      getContext = () => ({ drawImage: () => {} })
      convertToBlob = () => Promise.reject(new Error("encode"))
    }
    stubGlobal("OffscreenCanvas", Failing)
    expect(await decoder.decodeRawThumbnail(rawFile([{ width: 3000, height: 2000, sof: true }]))).toBeNull()
    expect(bitmaps.closed()).toBe(3)
  })

  it("is null when no candidate with a header decodes", async () => {
    stubImageBitmap()
    stubOffscreenCanvas()
    expect(
      await decoder.decodeRawThumbnail(rawFile([{ width: 3000, height: 2000, sof: true, broken: true }]))
    ).toBeNull()
  })

  it("re-encodes through a canvas data URL when OffscreenCanvas is missing", async () => {
    const bitmaps = stubImageBitmap()
    const canvases = stubCanvas()
    stubGlobal("OffscreenCanvas", undefined)
    const result = await decoder.decodeRawImage(rawFile([{ width: 5184, height: 3456, sof: true }]))
    expect(result).toEqual({ url: "data:image/jpeg;canvas-1", sharp: true })
    expect(bitmaps.options).toEqual([scaled(2048)])
    expect(canvases.canvases[0]).toMatchObject({ width: 2048, height: 1365 })
    expect(bitmaps.closed()).toBe(1)
  })

  it("has no preview when the data URL route cannot decode the candidate, or the file cannot be read", async () => {
    stubImageBitmap()
    stubCanvas()
    stubGlobal("OffscreenCanvas", undefined)
    expect(
      await decoder.decodeRawImage(rawFile([{ width: 5184, height: 3456, sof: true, broken: true }]))
    ).toBeNull()
    const unreadable = { arrayBuffer: () => Promise.reject(new Error("io")), size: 1 } as unknown as File
    expect(await decoder.decodeRawImage(unreadable)).toBeNull()
  })

  it("revokes the blob URL when the libraw result replaces it", async () => {
    stubImageBitmap()
    stubOffscreenCanvas()
    const urls = stubObjectUrls()
    plan.thumbnailData = async () => ({ format: "jpeg", data: rgb([0xff, 0xd8, 1, 2]) })
    const result = await decoder.decodeRawImage(rawFile([{ width: 5184, height: 3456, sof: true }]), {
      full: true
    })
    expect(result).toEqual({ url: "blob:fake-2", sharp: true })
    expect(urls.revoked).toEqual(["blob:fake-1"])
  })

  /** A file whose only JPEG is these bytes (after SOI FF D8) padded with filler. */
  const withHeader = (...bytes: number[]) =>
    new File([new Uint8Array([1, 0xff, 0xd8, ...bytes, ...new Array(20).fill(7)])], "x.nef")
  const sof = (width: number, height: number) => [
    0xff,
    0xc0,
    0,
    17,
    8,
    height >> 8,
    height & 255,
    width >> 8,
    width & 255
  ]

  it("skips fill bytes before a marker", async () => {
    const bitmaps = stubImageBitmap()
    stubOffscreenCanvas()
    stubObjectUrls()
    await decoder.decodeRawImage(withHeader(0xff, 0xff, ...sof(4000, 3000)))
    expect(bitmaps.options).toEqual([scaled(2048)])
  })

  it.each([
    ["an SOS before any SOF", withHeader(0xff, 0xda, 0, 4, 1, 1, ...sof(4000, 3000))],
    ["a stray byte instead of a marker", withHeader(0xff, 0xe0, 0, 4, 1, 1, 9, ...sof(4000, 3000))],
    ["a zero width", withHeader(...sof(0, 3000))],
    ["a zero height", withHeader(...sof(4000, 0))],
    ["a DHT that is not a frame header", withHeader(0xff, 0xc4, 0, 4, 1, 1, 0xff, 0xd9)],
    [
      "an SOF cut off by the end of the file",
      new File([new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8])], "x.nef")
    ]
  ])("falls back to decoding the largest spans for %s", async (_, file) => {
    const bitmaps = stubImageBitmap()
    stubCanvas()
    await decoder.decodeRawImage(file)
    expect(bitmaps.options).toEqual([undefined])
  })

  it("falls back to the old data URL path when no candidate has a readable header", async () => {
    const bitmaps = stubImageBitmap()
    stubCanvas()
    stubOffscreenCanvas()
    const file = rawFile([
      { width: 0, height: 0, sof: "none", size: 300 },
      { width: 0, height: 0, sof: "none", size: 100 }
    ])
    // the fake reads sizes from the filler bytes here; what matters is the plain decode and the data URL
    expect(await decoder.decodeRawImage(file)).toEqual({ url: "data:image/jpeg;canvas-1", sharp: true })
    expect(bitmaps.options).toEqual([undefined, undefined])
  })
})

describe("portrait RAW files", () => {
  const landscape = { width: 5184, height: 3456, sof: true } as const

  it.each([
    [6, [0, 1, -1, 0, 1365, 0]],
    [8, [0, -1, 1, 0, 0, 2048]]
  ])("stands an orientation-%i preview upright: canvas turned, picture rotated", async (orientation, matrix) => {
    stubImageBitmap()
    const canvases = stubOffscreenCanvas()
    stubObjectUrls()
    await decoder.decodeRawImage(rawFile([landscape], "shot.cr2", orientation))
    // the decoded bitmap is 2048 x 1365; the result is 1365 wide and 2048 tall
    expect(canvases.canvases[0]).toMatchObject({ width: 1365, height: 2048, transform: matrix })
  })

  it("turns half a turn without swapping the sides", async () => {
    stubImageBitmap()
    const canvases = stubOffscreenCanvas()
    stubObjectUrls()
    await decoder.decodeRawImage(rawFile([landscape], "shot.cr2", 3))
    expect(canvases.canvases[0]).toMatchObject({
      width: 2048,
      height: 1365,
      transform: [-1, 0, 0, -1, 2048, 1365]
    })
  })

  it("leaves an upright file, and one with no orientation tag, alone", async () => {
    stubImageBitmap()
    const canvases = stubOffscreenCanvas()
    stubObjectUrls()
    await decoder.decodeRawImage(rawFile([landscape], "shot.cr2", 1))
    await decoder.decodeRawImage(rawFile([landscape]))
    expect(canvases.canvases.map(c => c.transform)).toEqual([undefined, undefined])
  })

  it("does not turn a preview that carries its own EXIF, which the browser already applies", async () => {
    stubImageBitmap()
    const canvases = stubOffscreenCanvas()
    stubObjectUrls()
    await decoder.decodeRawImage(rawFile([{ ...landscape, exif: true }], "shot.cr2", 6))
    expect(canvases.canvases[0]).toMatchObject({ width: 2048, height: 1365 })
    expect(canvases.canvases[0].transform).toBeUndefined()
  })

  it("also turns the data URL path (no OffscreenCanvas, or no readable header)", async () => {
    stubImageBitmap()
    const canvases = stubCanvas()
    stubGlobal("OffscreenCanvas", undefined)
    await decoder.decodeRawImage(rawFile([landscape], "shot.cr2", 6))
    expect(canvases.canvases[0]).toMatchObject({ width: 1365, height: 2048, transform: [0, 1, -1, 0, 1365, 0] })
    stubOffscreenCanvas()
    await decoder.decodeRawImage(rawFile([{ width: 3000, height: 2000, sof: "none", size: 100 }], "a.cr2", 8))
    expect(canvases.canvases[1].transform).toBeDefined()
    await decoder.decodeRawImage(
      rawFile([{ width: 3000, height: 2000, sof: "none", size: 100, exif: true }], "b.cr2", 8)
    )
  })

  it("reports a portrait RAW's size on its side", async () => {
    stubImageBitmap()
    expect(await decoder.getRawDimensions(rawFile([{ width: 600, height: 400 }], "a.cr2", 6))).toEqual({
      width: 400,
      height: 600
    })
    expect(await decoder.getRawDimensions(rawFile([{ width: 600, height: 400 }], "a.cr2", 1))).toEqual({
      width: 600,
      height: 400
    })
  })

  it("reads a big-endian TIFF and ignores a directory that is not valid", async () => {
    stubImageBitmap()
    const jpeg = [0xff, 0xd8, 0xff, 6, 4, 0]
    const big = [
      0x4d,
      0x4d,
      0,
      42,
      0,
      0,
      0,
      8,
      0,
      1,
      0x01,
      0x12,
      0,
      3,
      0,
      0,
      0,
      1,
      0,
      8,
      0,
      0,
      0,
      0,
      0,
      0,
      ...jpeg
    ]
    expect(await decoder.getRawDimensions(new File([new Uint8Array(big)], "a.nef"))).toEqual({
      width: 400,
      height: 600
    })
    const noTag = [
      0x49,
      0x49,
      42,
      0,
      8,
      0,
      0,
      0,
      1,
      0,
      0x0f,
      0x01,
      3,
      0,
      1,
      0,
      0,
      0,
      6,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      ...jpeg
    ]
    expect(await decoder.getRawDimensions(new File([new Uint8Array(noTag)], "a.nef"))).toEqual({
      width: 600,
      height: 400
    })
    const badValue = [...noTag]
    badValue.splice(10, 2, 0x12, 0x01)
    badValue.splice(18, 1, 9)
    expect(await decoder.getRawDimensions(new File([new Uint8Array(badValue)], "a.nef"))).toEqual({
      width: 600,
      height: 400
    })
    const wildOffset = [0x49, 0x49, 42, 0, 0xff, 0, 0, 0, ...new Array<number>(8).fill(0), ...jpeg]
    expect(await decoder.getRawDimensions(new File([new Uint8Array(wildOffset)], "a.nef"))).toEqual({
      width: 600,
      height: 400
    })
    const notTiff = [1, 2, ...new Array<number>(14).fill(0), ...jpeg]
    expect(await decoder.getRawDimensions(new File([new Uint8Array(notTiff)], "a.nef"))).toEqual({
      width: 600,
      height: 400
    })
  })
})

describe("embedded preview in a worker", () => {
  // The pool keeps its workers between tests, so one class serves them all and the test sets what it answers.
  type Job = { file: File; maxDim: number }
  let jobs: Job[]
  let answer: (job: Job) => unknown
  class AnsweringWorker {
    onmessage: ((event: { data: unknown }) => void) | null = null
    postMessage(job: Job) {
      jobs.push(job)
      queueMicrotask(() => this.onmessage?.({ data: answer(job) }))
    }
  }
  const stubWorker = (reply: (job: Job) => unknown) => {
    jobs = []
    answer = reply
    stubGlobal("Worker", AnsweringWorker)
    return jobs
  }
  const file = () => rawFile([{ width: 5184, height: 3456, sof: true, size: 5000 }])

  it("gives the worker's preview a URL on the main thread and decodes nothing there", async () => {
    const bitmaps = stubImageBitmap()
    const urls = stubObjectUrls()
    const jobs = stubWorker(() => ({ blob: new Blob(["jpeg"]), width: 5184 }))
    expect(await decoder.decodeRawImage(file())).toEqual({ url: "blob:fake-1", sharp: true })
    expect(jobs.map(j => j.maxDim)).toEqual([2048])
    expect(urls.created).toHaveLength(1)
    expect(bitmaps.options).toEqual([])
  })

  it("makes the thumbnails in their own, smaller size", async () => {
    stubObjectUrls()
    const jobs = stubWorker(() => ({ blob: new Blob(["jpeg"]), width: 5184 }))
    expect(await decoder.decodeRawThumbnail(file())).toBe("blob:fake-1")
    expect(jobs.map(j => j.maxDim)).toEqual([512])
  })

  it("has no preview when the worker found none", async () => {
    stubWorker(() => null)
    expect(await decoder.decodeRawImage(file())).toBeNull()
  })

  it("decodes on the main thread what the worker cannot do", async () => {
    stubImageBitmap()
    stubOffscreenCanvas()
    stubObjectUrls()
    stubWorker(() => "unsupported")
    expect(await decoder.decodeRawImage(file())).toEqual({ url: "blob:fake-1", sharp: true })
  })
})

describe("browserDecoder", () => {
  it("hands the three RAW functions to the engine under the names of the port", async () => {
    const { browserDecoder } = await import("../../decoder")
    expect(browserDecoder.rawDimensions).toBe(decoder.getRawDimensions)
    expect(browserDecoder.decodeRaw).toBe(decoder.decodeRawImage)
    expect(browserDecoder.rawThumbnail).toBe(decoder.decodeRawThumbnail)
  })
})
