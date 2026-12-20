import { describe, expect, it } from "bun:test"

import { labelAction } from "../../../helpers"

describe("labelAction", () => {
  it("clears the current label on 'No color'", () => {
    expect(labelAction("red", null)).toEqual({ kind: "label", value: "red" })
  })
  it("does nothing on 'No color' without a label", () => {
    expect(labelAction(null, null)).toBeNull()
  })
  it("sets a different color and ignores the current one again", () => {
    expect(labelAction("red", "blue")).toEqual({ kind: "label", value: "blue" })
    expect(labelAction("red", "red")).toBeNull()
  })
})
