import { describe, expect, it } from "bun:test"

import { inlineParts } from "../../../helpers"

describe("inlineParts", () => {
  it("splits at code, bold and links, with a unique key per part", () => {
    const parts = inlineParts("a `b` **c** [d](e)**f**")
    expect(parts.map(p => p.part)).toEqual(["a ", "`b`", " ", "**c**", " ", "[d](e)", "", "**f**", ""])
    expect(new Set(parts.map(p => p.key)).size).toBe(parts.length)
  })

  it("keeps a lone star as text", () => {
    expect(inlineParts("a * b ** c").map(p => p.part)).toEqual(["a * b ** c"])
  })
})
