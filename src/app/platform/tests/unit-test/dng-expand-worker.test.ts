import { afterEach, describe, expect, it } from "bun:test"
import { stubGlobal, unstubAllGlobals } from "@/test/globals"

afterEach(unstubAllGlobals)

describe("dng-expand.worker", () => {
  it("answers each file with its bytes, and a file it cannot read with null", async () => {
    const posted: unknown[] = []
    stubGlobal("postMessage", (message: unknown) => void posted.push(message))
    await import("../../dng-expand.worker")
    const onmessage = (self as unknown as { onmessage: (event: unknown) => Promise<void> }).onmessage
    await onmessage({ data: new File([new Uint8Array([1, 2, 3])], "plain.dng") })
    expect((posted[0] as ArrayBuffer).byteLength).toBe(3)
    await onmessage({ data: { arrayBuffer: () => Promise.reject(new Error("io")) } })
    expect(posted[1]).toBeNull()
  })
})
