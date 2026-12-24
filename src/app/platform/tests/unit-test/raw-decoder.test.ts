import { beforeAll, beforeEach, describe, expect, it, mock, vi } from "bun:test"
import { stubGlobal } from "@/test/globals"
import { advanceTimers } from "@/test/wait"
import { buildDng, u16Bytes } from "./dng-builder"
import { rawFile, stubCanvas, stubImageBitmap, stubObjectUrls, stubOffscreenCanvas } from "./media-fakes"

/** What the next fake LibRaw instance does; each test sets the parts it cares about. */
interface Plan {
  open?: () => Promise<unknown>
  thumbnailData?: () => Promise<unknown>
  metadata?: () => Promise<unknown>
  imageData?: () => Promise<unknown>
}

let plan: Plan = {}
const instances: FakeLibRaw[] = []

/** The shape of the LibRaw engine's API: replies arrive through `worker.onmessage` by message id; no `onerror` of its own. */
class FakeLibRaw {
  pending = new Map<number, { resolve: (out: unknown) => void; reject: (error: Error) => void }>()
  nextId = 0
  disposed = false
  worker: {
    onmessage: (event: { data: { id: number; out?: unknown; error?: string } }) => void
    onerror?: () => void
  } = {
    onmessage: ({ data }) => {
      const call = this.pending.get(data?.id)
      if (!call) return
      this.pending.delete(data.id)
      if (data.error) call.reject(new Error(data.error))
      else call.resolve(data.out)
    }
  }
  constructor() {
    instances.push(this)
  }
  run = (answer: () => Promise<unknown>) =>
    new Promise((resolve, reject) => {
      const id = this.nextId++
      this.pending.set(id, { resolve, reject })
      answer().then(
        out => this.worker.onmessage({ data: { id, out } }),
        (error: Error) => this.worker.onmessage({ data: { id, error: error.message } })
      )
    })
  dispose = () => {
    this.disposed = true
    for (const { reject } of this.pending.values()) reject(new Error("LibRaw disposed"))
    this.pending.clear()
  }
  opened: Uint8Array | null = null
  open = (bytes: Uint8Array) => {
    this.opened = bytes
    return this.run(plan.open ?? (async () => undefined))
  }
  thumbnailData = () => this.run(plan.thumbnailData ?? (async () => null))
  imageData = () => this.run(plan.imageData ?? (async () => null))
  metadata = () => this.run(plan.metadata ?? (async () => null))
}

type Decoder = typeof import("../../raw-decoder")
let decoder: Decoder

beforeAll(async () => {
  mock.module("../../engines/libraw/index.js", () => ({ default: FakeLibRaw }))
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
const rgb = (pixels: number[]) => new Uint8Array(pixels)
/** A sensor decode of a gray strip `width` pixels long. */
const strip = (width: number) => async () => ({ width, height: 1, data: new Uint8Array(width * 3).fill(9) })
/** A JPEG thumbnail as LibRaw hands it over. */
const jpegThumb = async () => ({ format: "jpeg", width: 160, height: 120, data: rgb([0xff, 0xd8, 1, 2]) })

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

  it("takes LibRaw's sensor size without a JPEG, or when the JPEG is much smaller", async () => {
    stubImageBitmap()
    plan.metadata = async () => ({ width: 3040, height: 2016 })
    expect(await decoder.getRawDimensions(plainRaw())).toEqual({ width: 3040, height: 2016 })
    expect(await decoder.getRawDimensions(rawFile([{ width: 380, height: 252 }]))).toEqual({
      width: 3040,
      height: 2016
    })
    expect(await decoder.getRawDimensions(rawFile([{ width: 3000, height: 2000 }]))).toEqual({
      width: 3000,
      height: 2000
    })
    expect(instances.map(raw => raw.disposed)).toEqual([true, true, true])
  })

  it("keeps the JPEG's size when LibRaw knows none or fails", async () => {
    stubImageBitmap()
    plan.metadata = async () => ({ width: 0, height: 0 })
    expect(await decoder.getRawDimensions(rawFile([{ width: 600, height: 400 }]))).toEqual({
      width: 600,
      height: 400
    })
    plan.open = () => Promise.reject(new Error("not a RAW"))
    expect(await decoder.getRawDimensions(plainRaw())).toBeNull()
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

  it("with full, prefers a larger sensor decode over a small embedded preview and frees the preview", async () => {
    stubImageBitmap()
    stubCanvas()
    const urls = stubObjectUrls()
    plan.imageData = strip(300)
    const result = await decoder.decodeRawImage(rawFile([{ width: 200, height: 100 }]), { full: true })
    expect(result).toEqual({ url: "data:image/jpeg;canvas-2", sharp: true })
    expect(urls.revoked).toEqual(["data:image/jpeg;canvas-1"])
  })

  it("with full, decodes with libraw when the sharp embedded preview is already shown whole", async () => {
    stubImageBitmap()
    stubCanvas()
    plan.imageData = strip(1700)
    const result = await decoder.decodeRawImage(rawFile([{ width: 1600, height: 1000 }]), { full: true })
    expect(result).toEqual({ url: "data:image/jpeg;canvas-2", sharp: true })
  })

  it("with full, never replaces the embedded preview with a picture that is not larger", async () => {
    stubImageBitmap()
    stubCanvas()
    const urls = stubObjectUrls()
    plan.imageData = strip(1600)
    const file = rawFile([{ width: 1600, height: 1000 }])
    expect(await decoder.decodeRawImage(file, { full: true })).toEqual({
      url: "data:image/jpeg;canvas-1",
      sharp: true
    })
    plan.imageData = undefined
    plan.thumbnailData = jpegThumb
    expect((await decoder.decodeRawImage(file, { full: true }))?.url).toBe("data:image/jpeg;canvas-3")
    expect(urls.revoked).toEqual(["data:image/jpeg;canvas-2", "blob:fake-1"])
  })

  it("with full, shows a bigger embedded JPEG at up to 4096 px instead of starting libraw", async () => {
    stubImageBitmap()
    const canvases = stubCanvas()
    const urls = stubObjectUrls()
    const huge = rawFile([{ width: 6000, height: 4000 }])
    Object.defineProperty(huge, "size", { value: 90 * 1024 * 1024 })
    const result = await decoder.decodeRawImage(huge, { full: true })
    expect(result).toEqual({ url: "data:image/jpeg;canvas-2", sharp: true })
    expect(canvases.canvases[1]).toMatchObject({ width: 4096, height: 2731 })
    expect(urls.revoked).toEqual(["data:image/jpeg;canvas-1"])
    expect(instances).toHaveLength(0)
  })

  it("with full, keeps the preview when the bigger decode of it fails", async () => {
    stubImageBitmap()
    stubCanvas()
    const real = globalThis.createImageBitmap
    let calls = 0
    stubGlobal("createImageBitmap", (blob: Blob, options?: ImageBitmapOptions) =>
      calls++ ? Promise.reject(new Error("out of memory")) : real(blob, options)
    )
    expect(await decoder.decodeRawImage(rawFile([{ width: 6000, height: 4000 }]), { full: true })).toEqual({
      url: "data:image/jpeg;canvas-1",
      sharp: true
    })
    expect(instances).toHaveLength(0)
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
  it("prefers the sensor decode over LibRaw's thumbnail", async () => {
    stubCanvas()
    plan.thumbnailData = jpegThumb
    plan.imageData = strip(2)
    expect(await fullUrl(plainRaw())).toMatch(/^data:image\/jpeg/)
  })

  it.each([
    ["has nothing", async () => null],
    [
      "fails",
      async () => {
        throw new Error("unsupported compression")
      }
    ]
  ])("falls back to LibRaw's JPEG thumbnail when the sensor decode %s", async (_, imageData) => {
    const urls = stubObjectUrls()
    plan.imageData = imageData
    plan.thumbnailData = jpegThumb
    expect(await fullUrl(plainRaw())).toBe("blob:fake-1")
    expect(urls.created[0].type).toBe("image/jpeg")
  })

  it("recognises a JPEG thumbnail by its marker when the format says otherwise", async () => {
    stubObjectUrls()
    plan.thumbnailData = async () => ({ format: "bitmap", width: 4, height: 3, data: rgb([0xff, 0xd8, 0, 0]) })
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
  ])("is null without a sensor decode and with %s", async (_, thumbnailData) => {
    plan.thumbnailData = thumbnailData
    expect(await fullUrl(plainRaw())).toBeNull()
  })

  it("bounds a big sensor decode to 4096 px", async () => {
    const canvases = stubCanvas()
    plan.imageData = strip(8192)
    expect(await fullUrl(plainRaw())).toBe("data:image/jpeg;canvas-2")
    expect(canvases.canvases[1]).toMatchObject({ width: 4096, height: 1 })
  })

  it("is null when the canvas to bound a big decode has no 2D context", async () => {
    stubCanvas()
    const real = document.createElement.bind(document)
    let made = 0
    vi.spyOn(document, "createElement").mockImplementation(((tag: string) => {
      const element = real(tag)
      if (tag === "canvas" && ++made === 2)
        (element as unknown as { getContext: () => null }).getContext = () => null
      return element
    }) as typeof document.createElement)
    plan.imageData = strip(8192)
    expect(await fullUrl(plainRaw())).toBeNull()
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

  it("disposes the instance after every decode", async () => {
    stubCanvas()
    plan.imageData = strip(2)
    await fullUrl(plainRaw())
    plan.open = () => Promise.reject(new Error("bad raw"))
    await fullUrl(plainRaw())
    expect(instances.map(raw => raw.disposed)).toEqual([true, true])
  })

  it("gives up at once when the worker fails to start or crashes", async () => {
    plan.open = () => new Promise(() => {})
    const result = fullUrl(plainRaw())
    await settle()
    instances[0].worker.onerror?.()
    expect(await result).toBeNull()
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

describe("JPEG header segments", () => {
  /** A TIFF tagged `orientation` 6 around one JPEG made of `segments` and a 4000 x 3000 frame header. */
  const tagged = (...segments: number[]) =>
    new File(
      [
        new Uint8Array([
          0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 0x01, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0
        ]),
        new Uint8Array([0xff, 0xd8, ...segments, 0xff, 0xc0, 0, 8, 8, 0x0b, 0xb8, 0x0f, 0xa0, 3])
      ],
      "a.dng"
    )
  const jfif = [0xff, 0xe0, 0, 4, 0, 0]
  const exif = (...body: number[]) => [0xff, 0xe1, 0, 6 + body.length, 0x45, 0x78, 0x69, 0x66, ...body]

  it("does not turn a JPEG twice when its EXIF follows a JFIF segment", async () => {
    stubImageBitmap()
    const canvases = stubOffscreenCanvas()
    stubObjectUrls()
    await decoder.decodeRawImage(tagged(...jfif, ...exif()))
    expect(canvases.canvases[0].transform).toBeUndefined()
  })

  it("bounds the longest side when the browser has already turned the JPEG", async () => {
    const canvases = stubOffscreenCanvas()
    stubObjectUrls()
    stubGlobal("createImageBitmap", async () => ({ width: 2048, height: 2731, close: () => {} }))
    await decoder.decodeRawImage(tagged(...exif()))
    expect(canvases.canvases[0]).toMatchObject({ width: 1536, height: 2048 })
  })

  it("keeps a JPEG whole when its EXIF holds a thumbnail JPEG", async () => {
    stubImageBitmap()
    stubOffscreenCanvas()
    stubObjectUrls()
    let length = 0
    const real = globalThis.createImageBitmap
    stubGlobal("createImageBitmap", (blob: Blob) => {
      length = blob.size
      return real(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 8, 6, 0])]))
    })
    const file = tagged(...exif(0xff, 0xd8, 0xff, 0xd9))
    await decoder.decodeRawImage(file)
    expect(length).toBe(file.size - 26)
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

describe("a DNG LibRaw cannot decode", () => {
  let expanded: ArrayBuffer | null
  class Expander {
    onmessage: ((event: { data: unknown }) => void) | null = null
    postMessage() {
      queueMicrotask(() => this.onmessage?.({ data: expanded }))
    }
  }
  const dng = () =>
    new File([buildDng({ width: 2, height: 2, blocks: [u16Bytes([1, 2, 3, 4])], compression: 9 })], "a.gpr")

  it("goes to LibRaw as the uncompressed copy a worker made, or as it is when that failed", async () => {
    stubCanvas()
    stubGlobal("Worker", Expander)
    plan.imageData = strip(8)
    expanded = new ArrayBuffer(5)
    expect(await decoder.decodeRawThumbnail(dng())).toContain("data:image/jpeg")
    expect(instances[0].opened?.byteLength).toBe(5)

    expanded = null
    const file = dng()
    await decoder.decodeRawThumbnail(file)
    expect(instances[1].opened?.byteLength).toBe(file.size)
  })
})

describe("thumbnail of a RAW without an embedded JPEG", () => {
  const sensor = (width: number, height: number) => async () => ({
    width,
    height,
    data: new Uint8Array(width * height * 3).fill(9)
  })

  it("demosaics it, scaled to 512 px", async () => {
    const canvases = stubCanvas()
    plan.imageData = sensor(2000, 1000)
    expect(await decoder.decodeRawThumbnail(plainRaw())).toContain("data:image/jpeg")
    expect(canvases.canvases.at(-1)).toMatchObject({ width: 512, height: 256 })
    expect(instances.map(raw => raw.disposed)).toEqual([true])
  })

  it("takes them one at a time", async () => {
    stubCanvas()
    const release: (() => void)[] = []
    plan.imageData = () => new Promise(resolve => release.push(() => resolve(null)))
    const both = [decoder.decodeRawThumbnail(plainRaw()), decoder.decodeRawThumbnail(plainRaw())]
    await settle()
    expect(instances).toHaveLength(1)
    release[0]()
    await settle()
    expect(instances).toHaveLength(2)
    release[1]()
    expect(await Promise.all(both)).toEqual([null, null])
  })

  it("leaves a file over 80 MB alone", async () => {
    const big = plainRaw()
    Object.defineProperty(big, "size", { value: 81 * 1024 * 1024 })
    expect(await decoder.decodeRawThumbnail(big)).toBeNull()
    expect(instances).toHaveLength(0)
  })
})
