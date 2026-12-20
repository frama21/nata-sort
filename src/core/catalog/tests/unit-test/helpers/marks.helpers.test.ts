import "@/test/node-env"
import { describe, expect, it } from "bun:test"

import { NO_MARKS } from "../../../constants"
import { applyAction, marksOf } from "../../../helpers"
import type { Catalog } from "../../../types"

describe("applyAction", () => {
  it("pressing the same value again clears it; Shift+0 always clears", () => {
    const rated = applyAction(NO_MARKS, { kind: "rating", value: 4 })
    expect(rated.rating).toBe(4)
    expect(applyAction(rated, { kind: "rating", value: 4 }).rating).toBe(0)
    expect(applyAction(rated, { kind: "rating", value: 2 }).rating).toBe(2)
    expect(applyAction(rated, { kind: "rating", value: 0 }).rating).toBe(0)
    const red = applyAction(NO_MARKS, { kind: "label", value: "red" })
    expect(red.colorLabel).toBe("red")
    expect(applyAction(red, { kind: "label", value: "red" }).colorLabel).toBeNull()
    const teal = applyAction(red, { kind: "label", value: "#14b8a6" })
    expect(teal.colorLabel).toBe("#14b8a6")
    expect(applyAction(teal, { kind: "label", value: "#14b8a6" }).colorLabel).toBeNull()
    const pick = applyAction(NO_MARKS, { kind: "flag", value: "pick" })
    expect(applyAction(pick, { kind: "flag", value: "reject" }).flag).toBe("reject")
    expect(applyAction(pick, { kind: "flag", value: "pick" }).flag).toBeNull()
  })
})

describe("marksOf", () => {
  it("lists the files that have data, by path", () => {
    const file = (path: string, rating: number) => ({ path, rating, colorLabel: null, flag: null })
    const catalog = { files: { a: file("a.jpg", 3), b: file("b.jpg", 0) } } as unknown as Catalog
    expect([...marksOf(catalog)]).toEqual([["a.jpg", { rating: 3, colorLabel: null, flag: null }]])
  })
  it("keeps a hex label", () => {
    const catalog = {
      files: { a: { path: "a.jpg", rating: 0, colorLabel: "#14b8a6", flag: null } }
    } as unknown as Catalog
    expect(marksOf(catalog).get("a.jpg")?.colorLabel).toBe("#14b8a6")
  })
  it("reads a catalog of a newer schema that has no files as empty", () => {
    expect(marksOf({ app: "creative-suite", schemaVersion: 99 } as unknown as Catalog).size).toBe(0)
  })
})
