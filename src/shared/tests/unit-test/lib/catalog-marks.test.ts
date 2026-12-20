import { describe, expect, it } from "bun:test"

import { catalogAction, catalogShortcut } from "@/shared/lib/catalog-marks"
import { type SortFolder } from "@/core/project"
import { releaseCatalogShortcuts } from "@/core/folders"

const key = (code: string, extra: Partial<KeyboardEventInit> = {}) =>
  new KeyboardEvent("keydown", { code, key: "?", shiftKey: true, bubbles: true, ...extra })

describe("catalog shortcuts", () => {
  it("matches digits by code, with Shift, also on the numpad", () => {
    expect(catalogAction(key("Digit3"))).toEqual({ kind: "rating", value: 3 })
    expect(catalogAction(key("Numpad5"))).toEqual({ kind: "rating", value: 5 })
    expect(catalogAction(key("Digit0"))).toEqual({ kind: "rating", value: 0 })
    expect(catalogAction(key("Digit6"))).toEqual({ kind: "label", value: "red" })
    expect(catalogAction(key("Numpad9"))).toEqual({ kind: "label", value: "blue" })
    // Without Shift a digit stays a folder shortcut.
    expect(catalogAction(key("Digit3", { shiftKey: false, key: "3" }))).toBeNull()
    expect(catalogAction(key("Digit3", { ctrlKey: true }))).toBeNull()
  })

  it("maps P and X to the flags, without Shift", () => {
    expect(catalogAction(key("KeyP", { key: "p", shiftKey: false }))).toEqual({ kind: "flag", value: "pick" })
    expect(catalogAction(key("KeyX", { key: "x", shiftKey: false }))).toEqual({ kind: "flag", value: "reject" })
    expect(catalogAction(key("KeyP", { key: "P", shiftKey: true }))).toBeNull()
  })

  it("does not act while typing in a field", () => {
    const input = document.createElement("input")
    document.body.append(input)
    const e = key("Digit2")
    input.dispatchEvent(e)
    Object.defineProperty(e, "target", { value: input })
    expect(catalogShortcut(e)).toBeNull()
    const plain = key("Digit2")
    document.body.dispatchEvent(plain)
    expect(catalogShortcut(plain)).toEqual({ kind: "rating", value: 2 })
  })
})

describe("folder shortcuts that clash with the catalog", () => {
  const folder = (name: string, shortcut: string | null): SortFolder => ({
    id: name,
    name,
    shortcut,
    color: "c",
    createdAt: 0,
    dirHandle: null
  })

  it("releases P and X in any case, keeps the folders and the other keys", () => {
    const { folders, released } = releaseCatalogShortcuts([
      folder("Keep", "p"),
      folder("Bin", "X"),
      folder("Web", "w"),
      folder("None", null)
    ])
    expect(released).toEqual(["Keep", "Bin"])
    expect(folders.map(f => [f.name, f.shortcut])).toEqual([
      ["Keep", null],
      ["Bin", null],
      ["Web", "w"],
      ["None", null]
    ])
    expect(releaseCatalogShortcuts(folders).released).toEqual([])
  })
})
