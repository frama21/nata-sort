import "@/test/node-env"
import { describe, expect, it } from "bun:test"

import { NO_MARKS, applyAction } from "../../marks"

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
    const pick = applyAction(NO_MARKS, { kind: "flag", value: "pick" })
    expect(applyAction(pick, { kind: "flag", value: "reject" }).flag).toBe("reject")
    expect(applyAction(pick, { kind: "flag", value: "pick" }).flag).toBeNull()
  })
})
