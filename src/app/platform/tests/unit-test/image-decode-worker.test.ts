import { afterAll, afterEach, beforeAll, describe, expect, it, mock } from "bun:test"
import { stubGlobal, unstubAllGlobals } from "@/test/globals"
import type { ImageAnswer, ImageRequest } from "../../image-decode.worker"
import { stubImaging } from "./image-fakes"

/** What each fake decoder answers. */
let answer: (format: string, maxDim: number) => unknown
const posted: ImageAnswer[] = []
let send: (request: Omit<ImageRequest, "file">) => Promise<ImageAnswer>
const before = { onmessage: self.onmessage, post: globalThis.postMessage }

beforeAll(async () => {
  for (const [path, name, format] of [
    ["../../heic-decoder", "decodeHeic", "heic"],
    ["../../tiff-decoder", "decodeTiff", "tiff"],
    ["../../jp2-decoder", "decodeJp2", "jp2"],
    ["../../jxl-decoder", "decodeJxl", "jxl"]
  ]) {
    mock.module(path, () => ({ [name]: async (_: File, maxDim: number) => answer(format, maxDim) }))
  }
  globalThis.postMessage = ((data: ImageAnswer) => posted.push(data)) as typeof postMessage
  await import("../../image-decode.worker")
  const handle = self.onmessage as unknown as (event: { data: ImageRequest }) => Promise<void>
  send = async request => {
    await handle({ data: { file: new File(["x"], "a"), ...request } })
    return posted.pop()!
  }
})
afterEach(unstubAllGlobals)
afterAll(() => {
  self.onmessage = before.onmessage
  globalThis.postMessage = before.post
  mock.restore()
})

describe("image decode worker", () => {
  it("answers the size and a JPEG, from the decoder of the format", async () => {
    stubImaging()
    const asked: string[] = []
    answer = format => {
      asked.push(format)
      return { width: 4, height: 2, pixels: { data: new Uint8ClampedArray(32), width: 4, height: 2 } }
    }
    for (const format of ["heic", "tiff", "jp2", "jxl"] as const) {
      expect(await send({ format, maxDim: 512 })).toMatchObject({ width: 4, height: 2, blob: expect.any(Blob) })
    }
    expect(asked).toEqual(["heic", "tiff", "jp2", "jxl"])
  })

  it("answers the size alone when asked for it", async () => {
    answer = () => ({ width: 4, height: 2 })
    expect(await send({ format: "tiff", maxDim: 0 })).toEqual({ width: 4, height: 2, blob: undefined })
  })

  it("says when this device has no decoder for the file", async () => {
    answer = () => "unsupported"
    expect(await send({ format: "heic", maxDim: 512 })).toEqual({ unsupported: true })
  })

  it("is null when the file does not decode, encode or throws", async () => {
    stubImaging({ context: false })
    stubGlobal("fetch", undefined)
    answer = () => null
    expect(await send({ format: "jp2", maxDim: 512 })).toBeNull()
    answer = () => ({ width: 1, height: 1, pixels: { data: new Uint8ClampedArray(4), width: 1, height: 1 } })
    expect(await send({ format: "jp2", maxDim: 512 })).toBeNull()
    answer = () => {
      throw new Error("damaged")
    }
    expect(await send({ format: "jp2", maxDim: 512 })).toBeNull()
  })
})
