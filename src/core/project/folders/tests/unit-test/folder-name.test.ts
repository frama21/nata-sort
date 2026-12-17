import "@/test/node-env"
import { describe, expect, it } from "bun:test"

import { validateFolderName } from "../../folder-name"

describe("validateFolderName", () => {
  it("trims and accepts a normal name", () => {
    expect(validateFolderName("  Keep  ")).toEqual({ ok: true, name: "Keep" })
  })

  it.each([
    ["empty", "   ", "folderName.empty", undefined],
    ["too long", "a".repeat(201), "folderName.tooLong", { max: 200 }],
    ["dot", ".", "folderName.invalid", undefined],
    ["dot-dot", "..", "folderName.invalid", undefined],
    ["path separator", "a/b", "folderName.illegalChars", undefined],
    ["backslash", "a\\b", "folderName.illegalChars", undefined],
    ["illegal character", "what?", "folderName.illegalChars", undefined],
    ["control character", "bad\u0007name", "folderName.illegalChars", undefined],
    ["trailing dot", "name.", "folderName.trailing", undefined],
    ["reserved device name", "CON", "folderName.reserved", { name: "CON" }],
    ["reserved device name with extension", "lpt1.txt", "folderName.reserved", { name: "lpt1.txt" }]
  ])("rejects a %s with its code", (_, input, code, params) => {
    const result = validateFolderName(input)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.code).toBe(code)
      expect(result.params).toEqual(params)
    }
  })

  it("accepts the maximum length", () => {
    expect(validateFolderName("a".repeat(200)).ok).toBe(true)
  })
})
