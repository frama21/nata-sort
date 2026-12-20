import "@/test/node-env"
import { describe, expect, it } from "bun:test"

import { memoryKeyValue } from "@/core/ports"

describe("memoryKeyValue", () => {
  it("keeps separate stores apart", () => {
    const a = memoryKeyValue()
    const b = memoryKeyValue()
    a.setItem("k", "v")
    expect(b.getItem("k")).toBeNull()
  })
})
