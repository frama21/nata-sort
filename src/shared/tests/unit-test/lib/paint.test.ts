import { describe, expect, it } from "bun:test"

import { CUSTOM_COLOR_START, folderPaint } from "@/shared/lib/paint"

describe("folderPaint", () => {
  it("gives a preset as its token class and no style", () => {
    expect(folderPaint("bg-folder-3")).toEqual({ className: "bg-folder-3" })
    expect(folderPaint("bg-folder-8")).toEqual({ className: "bg-folder-8" })
  })

  it("gives a canonical hex as inline style, with the text colour that reads on it", () => {
    expect(folderPaint("#ffffff")).toEqual({ style: { backgroundColor: "#ffffff", color: "#000000" } })
    expect(folderPaint("#102030")).toEqual({ style: { backgroundColor: "#102030", color: "#ffffff" } })
  })

  it("never lets an unvalidated string reach the style", () => {
    for (const bad of ["#FFF", "#FFFFFF", "#ffffff80", "red; background:url(x)", ""]) {
      expect(folderPaint(bad).style).toBeUndefined()
    }
  })
})

describe("CUSTOM_COLOR_START", () => {
  it("is the teal the picker opens with, a canonical hex", () => {
    expect(CUSTOM_COLOR_START).toBe("#14b8a6")
  })
})
