import { describe, expect, it } from "bun:test"

import type { SortFolder } from "../../../types/sorter.types"
import { isReservedShortcutKey, releaseCatalogShortcuts, validateShortcut } from "../../../utils/shortcut.utils"

const folder = (id: string, name: string, shortcut: string | null): SortFolder => ({
  id,
  name,
  shortcut,
  color: "red",
  createdAt: 1,
  dirHandle: null
})

describe("isReservedShortcutKey", () => {
  it("knows the keys bound to app actions, in any case", () => {
    expect(isReservedShortcutKey("U")).toBe(true)
    expect(isReservedShortcutKey("ArrowLeft")).toBe(true)
    expect(isReservedShortcutKey("g")).toBe(false)
  })
})

describe("validateShortcut", () => {
  const folders = [folder("a", "Good", "g"), folder("b", "Bad", null)]

  it("accepts a free key and normalises it to lower case", () => {
    expect(validateShortcut("K", folders, "b")).toEqual({ ok: true, key: "k" })
  })

  it("accepts the folder's own key again (it is being edited)", () => {
    expect(validateShortcut("G", folders, "a")).toEqual({ ok: true, key: "g" })
  })

  it("refuses an empty key", () => {
    expect(validateShortcut("", folders, "b")).toEqual({
      ok: false,
      reason: "A shortcut must be a single letter or number"
    })
  })

  it("refuses a key that runs an app action and names the action", () => {
    expect(validateShortcut("Escape", folders, "b")).toEqual({
      ok: false,
      reason: expect.stringMatching(/^That key is already used for ".+"$/)
    })
  })

  it("refuses a key that another folder already uses and names that folder", () => {
    expect(validateShortcut("G", folders, "b")).toEqual({
      ok: false,
      reason: 'The "G" key is already used by folder "Good"'
    })
  })
})

describe("releaseCatalogShortcuts", () => {
  it("clears P and X only and lists the folders that lost them", () => {
    const { folders, released } = releaseCatalogShortcuts([
      folder("a", "Picks", "P"),
      folder("b", "Rejects", "x"),
      folder("c", "Other", "k"),
      folder("d", "None", null)
    ])
    expect(released).toEqual(["Picks", "Rejects"])
    expect(folders.map(f => f.shortcut)).toEqual([null, null, "k", null])
  })
})
