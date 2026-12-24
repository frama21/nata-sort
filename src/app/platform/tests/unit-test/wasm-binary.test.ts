import { afterEach, describe, expect, it } from "bun:test"
import { stubGlobal, unstubAllGlobals } from "@/test/globals"
import { wasmBinary } from "../../wasm-binary"

afterEach(unstubAllGlobals)

describe("wasmBinary", () => {
  it("fetches a file once and tries a failed load again", async () => {
    let calls = 0
    let ok = false
    stubGlobal("fetch", async () => {
      calls++
      return new Response(new Uint8Array([7]), { status: ok ? 200 : 404 })
    })
    await expect(wasmBinary("/a.wasm")).rejects.toThrow("decoder missing")
    ok = true
    expect(new Uint8Array(await wasmBinary("/a.wasm"))).toEqual(new Uint8Array([7]))
    await wasmBinary("/a.wasm")
    expect(calls).toBe(2)
  })
})
