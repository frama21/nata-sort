import { describe, expect, it } from "bun:test"

import { compactParams, summarize } from "../../../helpers"

describe("audit helpers", () => {
  it("shortens parameters and summaries", () => {
    expect(
      compactParams({
        photos: ["a", "b"],
        folder: "x".repeat(200),
        long: Array.from({ length: 40 }, (_, i) => `p${i}`)
      })
    ).toEqual({
      photos: ["a", "b"],
      folder: `${"x".repeat(80)}…`,
      long: { count: 40, first: ["p0", "p1", "p2", "p3", "p4"] }
    })
    expect(summarize({ total: 3, photos: [{ name: "a" }], nested: { a: 1 } })).toBe('{"total":3}')
    expect(summarize({ s: "y".repeat(300) })).toHaveLength(120)
    expect(summarize("plain")).toBe("plain")
    expect(summarize(undefined)).toBe("")
    expect(summarize(null)).toBe("")
    expect(summarize(7)).toBe("7")
    expect([compactParams(5), compactParams(null), compactParams(true)]).toEqual([5, null, true])
  })
})
