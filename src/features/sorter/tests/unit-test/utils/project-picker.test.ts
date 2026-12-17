import { describe, expect, it } from "bun:test"

import { PROJECT_PICKER_OPTIONS } from "../../../utils/project-picker"

describe("project folder picker", () => {
  it("asks for read-write access at once (Chrome Android grants read-only otherwise)", () => {
    expect(PROJECT_PICKER_OPTIONS).toEqual({ id: "nata-project", mode: "readwrite" })
  })
})
