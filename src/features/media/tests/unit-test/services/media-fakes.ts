import { vi } from "bun:test"
import { stubGlobal } from "@/test/globals"

/** A canvas that records what was drawn; `context: null` mimics a browser without 2D support. */
export interface FakeCanvasOptions {
  context?: "ok" | "none" | "throws"
}

export interface FakeCanvasLog {
  canvases: { width: number; height: number; pixels?: Uint8ClampedArray; quality?: number }[]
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
 */
export function rawFile(
  jpegs: { width: number; height: number; size?: number; broken?: boolean }[],
  name = "shot.nef"
): File {
  const parts: number[] = [1, 2, 3]
  for (const j of jpegs) {
    const body = new Array<number>(Math.max(6, j.size ?? 6)).fill(7)
    body.splice(0, 6, 0xff, 0xd8, 0xff, j.width / 100, j.height / 100, j.broken ? 0xee : 0)
    parts.push(...body)
  }
  return new File([new Uint8Array(parts)], name)
}

/** `createImageBitmap` that reads the width and height out of the bytes `rawFile` wrote. Returns the closed-count. */
export function stubImageBitmap(): { closed: () => number } {
  let closed = 0
  stubGlobal("createImageBitmap", async (blob: Blob) => {
    const bytes = new Uint8Array(await blob.arrayBuffer())
    if (bytes[5] === 0xee) throw new Error("bad jpeg")
    return { width: bytes[3] * 100, height: bytes[4] * 100, close: () => void closed++ }
  })
  return { closed: () => closed }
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
