import { describe, expect, it } from "bun:test"
import { numberedName } from "../../../helpers/file-name.helpers"

describe("numberedName", () => {
  it("puts the number before the extension", () => expect(numberedName("a.jpg", 2)).toBe("a_2.jpg"))
  it("keeps only the last extension", () => expect(numberedName("a.b.jpg", 1)).toBe("a.b_1.jpg"))
  it("handles a name without an extension or with a leading dot", () => {
    expect(numberedName("README", 1)).toBe("README_1")
    expect(numberedName(".hidden", 1)).toBe(".hidden_1")
  })
})
