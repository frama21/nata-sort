import { afterEach, describe, expect, it, vi } from "bun:test"
import { stubGlobal, unstubAllGlobals } from "@/test/globals"
import type { ImageAnswer, ImageRequest } from "../../image-decode.worker"
import { MAX_FILE_BYTES } from "../../decoded-image"
import { decodeImage, imageDimensions, imageThumbnail } from "../../image-decoder"
import { stubObjectUrls } from "./media-fakes"

const jobs: ImageRequest[] = []
let answer: ImageAnswer = null
class AnsweringWorker {
  onmessage: ((event: { data: ImageAnswer }) => void) | null = null
  postMessage(job: ImageRequest) {
    jobs.push(job)
    queueMicrotask(() => this.onmessage?.({ data: answer }))
  }
}
const file = new File(["x"], "a.heic")

afterEach(() => {
  unstubAllGlobals()
  vi.restoreAllMocks()
  jobs.length = 0
})

describe("image decoder", () => {
  it("has nothing where there are no workers", async () => {
    stubGlobal("Worker", undefined)
    expect(await imageThumbnail(file, "heic")).toBeNull()
  })

  it("asks for each size and hands out blob URLs", async () => {
    stubGlobal("Worker", AnsweringWorker)
    const urls = stubObjectUrls()
    answer = { width: 4032, height: 3024, blob: new Blob(["jpeg"]) }
    expect(await imageThumbnail(file, "heic")).toBe("blob:fake-1")
    expect(await decodeImage(file, "heic")).toEqual({ url: "blob:fake-2", sharp: true })
    expect(await decodeImage(file, "tiff", { full: true })).toEqual({ url: "blob:fake-3", sharp: true })
    expect(await imageDimensions(file, "jp2")).toEqual({ width: 4032, height: 3024 })
    expect(jobs.map(job => job.maxDim)).toEqual([512, 2048, 4096, 0])
    expect(urls.created).toHaveLength(3)
  })

  it("does not read a file too big to hold in memory", async () => {
    stubGlobal("Worker", AnsweringWorker)
    answer = { width: 1, height: 1, blob: new Blob(["jpeg"]) }
    const huge = Object.defineProperty(new File(["x"], "scan.tif"), "size", { value: MAX_FILE_BYTES + 1 })
    expect(await decodeImage(huge, "tiff")).toBeNull()
    expect(jobs).toHaveLength(0)
  })

  it("says unsupported for the preview of a file this device cannot decode", async () => {
    stubGlobal("Worker", AnsweringWorker)
    answer = { unsupported: true }
    expect(await decodeImage(file, "heic")).toBe("unsupported")
    expect(await imageThumbnail(file, "heic")).toBeNull()
    expect(await imageDimensions(file, "heic")).toBeNull()
  })

  it("is null when the file does not decode", async () => {
    stubGlobal("Worker", AnsweringWorker)
    answer = null
    expect(await imageThumbnail(file, "heic")).toBeNull()
    expect(await decodeImage(file, "heic")).toBeNull()
    expect(await imageDimensions(file, "heic")).toBeNull()
  })
})
