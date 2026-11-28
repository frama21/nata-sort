// @vitest-environment jsdom
import { describe, expect, it } from "vitest"

import type { Catalog } from "@/shared/lib/catalog"
import { catalogStatus } from "@/shared/lib/catalog"
import { CATALOG_FILENAME, updateCatalog } from "../../../services/catalog.service"
import {
  NO_MARKS,
  applyAction,
  catalogAction,
  catalogShortcut,
  loadMarks,
  writeMarks
} from "../../../utils/catalog-marks.utils"
import type { SortFolder } from "../../../types/sorter.types"
import { releaseCatalogShortcuts } from "../../../utils/shortcut.utils"
import { asHandle, bytes, makeDir } from "./fake-fs"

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

describe("catalog marks on disk", () => {
  const catalogOf = async (dir: ReturnType<typeof makeDir>) =>
    JSON.parse(await dir.files.get(CATALOG_FILENAME)!.text()) as Catalog

  it("creates a valid catalog when missing, lazily, and reads it back", async () => {
    const root = makeDir()
    const file = bytes(2000, 1, "a.jpg")
    expect(await writeMarks(asHandle(root), [{ path: "a.jpg", file, marks: { ...NO_MARKS, rating: 3 } }])).toBe(
      "written"
    )
    const text = await root.files.get(CATALOG_FILENAME)!.text()
    expect(catalogStatus(text)).toBe("valid")
    const c = JSON.parse(text) as Catalog
    expect(Object.values(c.files)).toHaveLength(1)
    expect(Object.values(c.files)[0]).toMatchObject({ path: "a.jpg", rating: 3, colorLabel: null, flag: null })
    expect((await loadMarks(asHandle(root))).get("a.jpg")).toEqual({ ...NO_MARKS, rating: 3 })

    // The same file again updates its entry instead of adding one.
    await writeMarks(asHandle(root), [
      { path: "a.jpg", file, marks: { rating: 3, colorLabel: "green", flag: "pick" } }
    ])
    expect(Object.keys((await catalogOf(root)).files)).toHaveLength(1)
  })

  it("keeps a change another app wrote meanwhile (merge with the disk)", async () => {
    const root = makeDir()
    const file = bytes(2000, 1, "a.jpg")
    await writeMarks(asHandle(root), [{ path: "a.jpg", file, marks: { ...NO_MARKS, rating: 1 } }])
    const [id] = Object.keys((await catalogOf(root)).files)
    // Another app adds a keyword and a file between our read and write.
    await updateCatalog(asHandle(root), c => {
      c.files[id].keywords = ["wedding"]
      return c
    })
    await writeMarks(asHandle(root), [{ path: "a.jpg", file, marks: { ...NO_MARKS, rating: 5 } }])
    expect((await catalogOf(root)).files[id]).toMatchObject({ rating: 5, keywords: ["wedding"] })
  })

  it("never writes a damaged catalog", async () => {
    const root = makeDir()
    root.files.set(CATALOG_FILENAME, new File(["{ nope"], CATALOG_FILENAME))
    const file = bytes(10, 1, "a.jpg")
    expect(await writeMarks(asHandle(root), [{ path: "a.jpg", file, marks: { ...NO_MARKS, rating: 2 } }])).toBe(
      "corrupt"
    )
    expect(await root.files.get(CATALOG_FILENAME)!.text()).toBe("{ nope")
  })

  it("keeps a root file and a same-named file in a folder apart, even with the same content", async () => {
    const root = makeDir()
    const file = bytes(2000, 1, "a.jpg")
    await writeMarks(asHandle(root), [
      { path: "a.jpg", file, marks: { ...NO_MARKS, rating: 2 } },
      { path: "Keep/a.jpg", file, marks: { ...NO_MARKS, flag: "reject" } }
    ])
    const marks = await loadMarks(asHandle(root))
    expect(marks.get("a.jpg")).toEqual({ ...NO_MARKS, rating: 2 })
    expect(marks.get("Keep/a.jpg")).toEqual({ ...NO_MARKS, flag: "reject" })
    // Changing one leaves the other alone.
    await writeMarks(asHandle(root), [{ path: "Keep/a.jpg", file, marks: { ...NO_MARKS, rating: 5 } }])
    expect((await loadMarks(asHandle(root))).get("a.jpg")).toEqual({ ...NO_MARKS, rating: 2 })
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
