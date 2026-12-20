import { describe, expect, it, vi } from "bun:test"
import { stubGlobal } from "@/test/globals"
import { rawFile, stubImageBitmap, stubOffscreenCanvas } from "./media-fakes"

describe("raw-preview.worker", () => {
  it("answers each request with the preview of its file", async () => {
    const posted: unknown[] = []
    stubGlobal("postMessage", (message: unknown) => void posted.push(message))
    stubImageBitmap()
    stubOffscreenCanvas()
    await import("../../raw-preview.worker")
    const onmessage = (self as unknown as { onmessage: (event: unknown) => Promise<void> }).onmessage
    await onmessage({ data: { file: rawFile([{ width: 6000, height: 4000, sof: true }]), maxDim: 2048 } })
    expect(posted).toEqual([{ blob: expect.any(Blob), width: 6000 }])
    await onmessage({ data: { file: new File([new Uint8Array([1, 2, 3])], "plain.nef"), maxDim: 2048 } })
    expect(posted[1]).toBeNull()
    vi.restoreAllMocks()
  })
})
