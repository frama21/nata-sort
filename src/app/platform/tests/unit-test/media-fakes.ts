import { vi } from "bun:test"
import { stubGlobal } from "@/test/globals"

/** A canvas that records what was drawn; `context: null` mimics a browser without 2D support. */
export interface FakeCanvasOptions {
  context?: "ok" | "none" | "throws"
}

export interface FakeCanvasLog {
  canvases: { width: number; height: number; pixels?: Uint8ClampedArray; quality?: number; transform?: number[] }[]
}

/**
 * Makes `document.createElement("canvas")` return a fake whose `toDataURL` answers `data:<mime>;canvas-<n>`.
 * @param options How the 2D context behaves.
 * @returns What was drawn, for assertions.
 */
export function stubCanvas(options: FakeCanvasOptions = {}): FakeCanvasLog {
  const log: FakeCanvasLog = { canvases: [] }
  const real = document.createElement.bind(document)
  vi.spyOn(document, "createElement").mockImplementation(((tag: string) => {
    if (tag !== "canvas") return real(tag)
    const entry: FakeCanvasLog["canvases"][number] = { width: 0, height: 0 }
    log.canvases.push(entry)
    const canvas = {
      get width() {
        return entry.width
      },
      set width(v: number) {
        entry.width = v
      },
      get height() {
        return entry.height
      },
      set height(v: number) {
        entry.height = v
      },
      getContext: () => {
        if (options.context === "none") return null
        return {
          setTransform: (...m: number[]) => {
            entry.transform = m
          },
          drawImage: () => {
            if (options.context === "throws") throw new Error("draw failed")
          },
          createImageData: (w: number, h: number) => {
            if (options.context === "throws") throw new Error("no image data")
            return { data: new Uint8ClampedArray(w * h * 4) }
          },
          putImageData: (image: { data: Uint8ClampedArray }) => {
            entry.pixels = image.data
          }
        }
      },
      toDataURL: (_type: string, quality: number) => {
        entry.quality = quality
        return `data:image/jpeg;canvas-${log.canvases.length}`
      }
    }
    return canvas as unknown as HTMLCanvasElement
  }) as typeof document.createElement)
  return log
}

/**
 * Builds a RAW-like file: filler bytes with embedded "JPEGs" that start with FF D8 FF.
 * Byte 3 of each JPEG is its width in units of 100 px, byte 4 its height in units of 100 px, and byte 5 = 0xEE marks
 * a JPEG the fake decoder rejects. `size` is the total payload bytes of one JPEG (header included).
 * With `sof`, the JPEG instead carries a real header: SOI, an APP1 segment (byte 6 = 0xEE marks "does not decode"),
 * then an SOF0 segment declaring `width` x `height` as 16-bit numbers. With `sof: "none"` it has the same APP1 but
 * no SOF, like sensor data that merely starts with FF D8 FF.
 */
export function rawFile(
  jpegs: {
    width: number
    height: number
    size?: number
    broken?: boolean
    sof?: boolean | "none"
    exif?: boolean
  }[],
  name = "shot.nef",
  orientation?: number
): File {
  // With an orientation, the file opens like a little-endian TIFF whose first directory holds just that tag.
  const parts: number[] =
    orientation === undefined
      ? [1, 2, 3]
      : [0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 0x01, 3, 0, 1, 0, 0, 0, orientation, 0, 0, 0, 0, 0, 0, 0]
  for (const j of jpegs) {
    if (j.sof) {
      const head = [0xff, 0xd8, 0xff, 0xe1, 0, 8, j.broken ? 0xee : 0, 0, 0, 0, 0, 0]
      if (j.exif) head.splice(6, 4, 0x45, 0x78, 0x69, 0x66) // "Exif": the JPEG brings its own orientation
      if (j.sof !== "none") {
        head.push(0xff, 0xc0, 0, 17, 8, j.height >> 8, j.height & 0xff, j.width >> 8, j.width & 0xff, 3)
      }
      const body = new Array<number>(Math.max(head.length, j.size ?? 0)).fill(7)
      body.splice(0, head.length, ...head)
      parts.push(...body)
      continue
    }
    const body = new Array<number>(Math.max(6, j.size ?? 6)).fill(7)
    body.splice(0, 6, 0xff, 0xd8, 0xff, j.width / 100, j.height / 100, j.broken ? 0xee : 0)
    parts.push(...body)
  }
  return new File([new Uint8Array(parts)], name)
}

/** What `stubImageBitmap` saw: the resize options of each call and how many bitmaps were closed. */
export interface FakeBitmapLog {
  closed: () => number
  options: (ImageBitmapOptions | undefined)[]
  /** Decoded sizes of the calls, in order (after resizing). */
  sizes: { width: number; height: number }[]
}

/**
 * `createImageBitmap` that reads the width and height out of the bytes `rawFile` wrote (the SOF for `sof` files).
 * Honors `resizeWidth`/`resizeHeight` like a browser, and logs every call.
 */
export function stubImageBitmap(): FakeBitmapLog {
  let closed = 0
  const log: FakeBitmapLog = { closed: () => closed, options: [], sizes: [] }
  stubGlobal("createImageBitmap", async (blob: Blob, options?: ImageBitmapOptions) => {
    const bytes = new Uint8Array(await blob.arrayBuffer())
    log.options.push(options)
    const real = bytes[3] === 0xe1
    if ((real ? bytes[6] : bytes[5]) === 0xee) throw new Error("bad jpeg")
    let width = real ? (bytes[19] << 8) | bytes[20] : bytes[3] * 100
    let height = real ? (bytes[17] << 8) | bytes[18] : bytes[4] * 100
    if (options?.resizeWidth) {
      height = Math.round((height * options.resizeWidth) / width)
      width = options.resizeWidth
    } else if (options?.resizeHeight) {
      width = Math.round((width * options.resizeHeight) / height)
      height = options.resizeHeight
    }
    log.sizes.push({ width, height })
    return { width, height, close: () => void closed++ }
  })
  return log
}

/** A fake `OffscreenCanvas` whose `convertToBlob` records its options; `context: "none"` has no 2D context. */
export function stubOffscreenCanvas(context: "ok" | "none" = "ok"): {
  canvases: {
    width: number
    height: number
    options?: { type?: string; quality?: number }
    transform?: number[]
  }[]
} {
  const log: ReturnType<typeof stubOffscreenCanvas> = { canvases: [] }
  class FakeOffscreenCanvas {
    entry: (typeof log.canvases)[number]
    constructor(width: number, height: number) {
      this.entry = { width, height }
      log.canvases.push(this.entry)
    }
    getContext() {
      return context === "none"
        ? null
        : {
            setTransform: (...m: number[]) => {
              this.entry.transform = m
            },
            drawImage: () => {}
          }
    }
    async convertToBlob(options: { type?: string; quality?: number }) {
      this.entry.options = options
      return new Blob(["jpeg"], { type: options.type })
    }
  }
  stubGlobal("OffscreenCanvas", FakeOffscreenCanvas)
  return log
}

/** `URL.createObjectURL`/`revokeObjectURL` that count and name the blobs. */
export function stubObjectUrls(): { created: Blob[]; revoked: string[] } {
  const created: Blob[] = []
  const revoked: string[] = []
  vi.spyOn(URL, "createObjectURL").mockImplementation((blob: Blob | MediaSource) => {
    created.push(blob as Blob)
    return `blob:fake-${created.length}`
  })
  vi.spyOn(URL, "revokeObjectURL").mockImplementation((url: string) => void revoked.push(url))
  return { created, revoked }
}
