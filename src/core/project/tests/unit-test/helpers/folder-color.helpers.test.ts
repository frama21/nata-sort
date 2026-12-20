import { describe, expect, it } from "bun:test"

import { FOLDER_COLORS, normalizeFolderColor, type FolderColor } from "@/core/project"

describe("normalizeFolderColor", () => {
  it("offers seven presets and keeps each of them, and the legacy neutral one", () => {
    expect(FOLDER_COLORS).toHaveLength(7)
    for (const c of [...FOLDER_COLORS, "bg-folder-8"] as FolderColor[]) expect(normalizeFolderColor(c)).toBe(c)
  })

  it("keeps a canonical hex and makes a hex-like string canonical", () => {
    expect(normalizeFolderColor("#14b8a6")).toBe("#14b8a6")
    expect(normalizeFolderColor("#14B8A6")).toBe("#14b8a6")
    expect(normalizeFolderColor(" #FFF ")).toBe("#ffffff")
  })

  it("maps an old Tailwind class to a preset", () => {
    expect(normalizeFolderColor("bg-red-500")).toBe("bg-folder-1")
    expect(normalizeFolderColor("bg-pink-500")).toBe("bg-folder-7")
  })

  it("falls back to the neutral colour for anything else", () => {
    for (const bad of [undefined, null, 3, "", "red", "abc", "#12", "#gggggg", "#12345678", "constructor"])
      expect(normalizeFolderColor(bad)).toBe("bg-folder-8")
  })
})
