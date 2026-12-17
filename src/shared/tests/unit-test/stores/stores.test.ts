import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test"

import { stubGlobal } from "@/test/globals"
import { resetModules } from "@/test/modules"
import { beginSave, endSave, useSaveStore } from "@/shared/stores/save.store"
import { useProjectStore } from "@/shared/stores/project.store"
import { KEYBOARD_LAYOUT_QUERY, useSettingsDialog } from "@/shared/stores/settings-dialog.store"
import { addStatus, clearStatus, isActivityStatus, SUCCESS_MS, useStatusStore } from "@/shared/stores/status.store"
import { useViewMode } from "@/shared/stores/view-mode.store"

/** A localStorage that works, or one that throws like a blocked one. */
const blockedStorage = () =>
  stubGlobal("localStorage", {
    getItem: () => {
      throw new Error("blocked")
    },
    setItem: () => {
      throw new Error("blocked")
    },
    removeItem: () => {}
  })

const KEYS = ["nata.mcp", "nata-sort-shortcut-hints"]
const clearStorage = () => KEYS.forEach(key => localStorage.removeItem(key))
beforeEach(clearStorage)
afterEach(clearStorage)

describe("mcp.store", () => {
  const load = async () => {
    resetModules()
    return import("@/shared/stores/mcp.store")
  }

  it("starts off, on the app's default port, with no connection", async () => {
    const { useMcpStore, DEFAULT_MCP_PORT } = await load()
    expect(useMcpStore.getState()).toMatchObject({ enabled: false, port: DEFAULT_MCP_PORT, status: "off" })
  })

  it("accepts only integer ports from 1024 to 65535", async () => {
    const { isMcpPort } = await load()
    expect([1024, 65535, 3000].every(isMcpPort)).toBe(true)
    expect([1023, 65536, 80.5, Number.NaN, undefined as unknown as number].some(isMcpPort)).toBe(false)
  })

  it("restores the saved choice and ignores a saved port that is not valid", async () => {
    localStorage.setItem("nata.mcp", JSON.stringify({ enabled: true, port: 4000 }))
    let { useMcpStore } = await load()
    expect(useMcpStore.getState()).toMatchObject({ enabled: true, port: 4000 })

    localStorage.setItem("nata.mcp", JSON.stringify({ enabled: "yes", port: 12 }))
    const mod = await load()
    useMcpStore = mod.useMcpStore
    expect(useMcpStore.getState()).toMatchObject({ enabled: false, port: mod.DEFAULT_MCP_PORT })
  })

  it("falls back to the defaults for damaged or empty storage", async () => {
    localStorage.setItem("nata.mcp", "{not json")
    let mod = await load()
    expect(mod.useMcpStore.getState()).toMatchObject({ enabled: false, port: mod.DEFAULT_MCP_PORT })

    localStorage.setItem("nata.mcp", "42")
    mod = await load()
    expect(mod.useMcpStore.getState().enabled).toBe(false)

    blockedStorage()
    mod = await load()
    expect(mod.useMcpStore.getState()).toMatchObject({ enabled: false, port: mod.DEFAULT_MCP_PORT })
  })

  it("saves the switch and the port, and keeps the old port when a new one is invalid", async () => {
    const { useMcpStore } = await load()
    useMcpStore.getState().setEnabled(true)
    useMcpStore.getState().setPort(4100)
    expect(JSON.parse(localStorage.getItem("nata.mcp")!)).toEqual({ enabled: true, port: 4100 })

    useMcpStore.getState().setPort(5)
    expect(useMcpStore.getState().port).toBe(4100)
    expect(JSON.parse(localStorage.getItem("nata.mcp")!).port).toBe(4100)

    useMcpStore.getState().setStatus("connected")
    expect(useMcpStore.getState().status).toBe("connected")
    expect(localStorage.getItem("nata.mcp")).not.toContain("connected")
  })

  it("still changes for this session when storage refuses to save", async () => {
    const { useMcpStore } = await load()
    blockedStorage()
    useMcpStore.getState().setEnabled(true)
    useMcpStore.getState().setPort(4200)
    expect(useMcpStore.getState()).toMatchObject({ enabled: true, port: 4200 })
  })
})

describe("shortcut-hints.store", () => {
  const load = async () => {
    resetModules()
    return import("@/shared/stores/shortcut-hints.store")
  }

  it("shows the legend by default and remembers a choice to hide it", async () => {
    let { useShortcutHints } = await load()
    expect(useShortcutHints.getState().show).toBe(true)

    useShortcutHints.getState().setShow(false)
    expect(localStorage.getItem("nata-sort-shortcut-hints")).toBe("false")
    ;({ useShortcutHints } = await load())
    expect(useShortcutHints.getState().show).toBe(false)

    useShortcutHints.getState().setShow(true)
    expect(localStorage.getItem("nata-sort-shortcut-hints")).toBe("true")
  })

  it("works for the session when storage is blocked", async () => {
    blockedStorage()
    const { useShortcutHints } = await load()
    expect(useShortcutHints.getState().show).toBe(true)
    useShortcutHints.getState().setShow(false)
    expect(useShortcutHints.getState().show).toBe(false)
  })
})

describe("settings-dialog.store", () => {
  beforeEach(() => useSettingsDialog.setState({ open: false, tab: "about", suiteOpen: false }))

  it("opens on About unless asked for another tab, and never keeps the last tab", () => {
    const { show, setTab, setOpen } = useSettingsDialog.getState()
    show("shortcuts")
    expect(useSettingsDialog.getState()).toMatchObject({ open: true, tab: "shortcuts" })
    setTab("appearance")
    expect(useSettingsDialog.getState().tab).toBe("appearance")
    setOpen(false)
    expect(useSettingsDialog.getState().open).toBe(false)
    show()
    expect(useSettingsDialog.getState()).toMatchObject({ open: true, tab: "about" })
  })

  it("opens and closes the Suite workflow dialog on its own", () => {
    useSettingsDialog.getState().setSuiteOpen(true)
    expect(useSettingsDialog.getState()).toMatchObject({ suiteOpen: true, open: false })
    useSettingsDialog.getState().setSuiteOpen(false)
    expect(useSettingsDialog.getState().suiteOpen).toBe(false)
  })

  it("names the keyboard layout as wide with a fine pointer", () => {
    expect(KEYBOARD_LAYOUT_QUERY).toBe("(min-width: 720px) and (pointer: fine)")
  })
})

describe("view-mode.store", () => {
  it("switches between Single and Grid and opens the details sheet on its own", () => {
    expect(useViewMode.getState()).toMatchObject({ viewMode: "single", detailsOpen: false })
    useViewMode.getState().setViewMode("grid")
    useViewMode.getState().setDetailsOpen(true)
    expect(useViewMode.getState()).toMatchObject({ viewMode: "grid", detailsOpen: true })
    useViewMode.setState({ viewMode: "single", detailsOpen: false })
  })
})

describe("project.store", () => {
  it("holds the open project's name and its close action until cleared", () => {
    const close = vi.fn()
    useProjectStore.getState().open("Holiday", close)
    expect(useProjectStore.getState()).toMatchObject({ name: "Holiday", close })
    useProjectStore.getState().close?.()
    expect(close).toHaveBeenCalledOnce()

    useProjectStore.getState().clear()
    expect(useProjectStore.getState()).toMatchObject({ name: null, close: null })
  })
})

describe("save.store", () => {
  it("counts writes in flight and never goes below zero", () => {
    useSaveStore.setState({ pending: 0 })
    beginSave()
    beginSave()
    expect(useSaveStore.getState().pending).toBe(2)
    endSave()
    endSave()
    endSave()
    expect(useSaveStore.getState().pending).toBe(0)
  })
})

describe("status.store", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useStatusStore.setState({ statuses: [] })
  })
  afterEach(() => {
    vi.useRealTimers()
    useStatusStore.setState({ statuses: [] })
  })

  it("tells activity messages from toasts: only file and db messages that did not fail", () => {
    expect(isActivityStatus({ icon: "file", type: "loading" })).toBe(true)
    expect(isActivityStatus({ icon: "db", type: "success" })).toBe(true)
    expect(isActivityStatus({ icon: "file", type: "error" })).toBe(false)
    expect(isActivityStatus({ icon: "folder", type: "success" })).toBe(false)
  })

  it("keeps the newest three, newest first, and shows a repeat once", () => {
    for (const message of ["a", "b", "c", "d"]) addStatus({ type: "info", message, icon: "folder" })
    expect(useStatusStore.getState().statuses.map(s => s.message)).toEqual(["d", "c", "b"])

    addStatus({ type: "info", message: "b", icon: "folder" })
    expect(useStatusStore.getState().statuses.map(s => s.message)).toEqual(["b", "d", "c"])
  })

  it("a success in the activity indicator clears itself after SUCCESS_MS; a toast leaves that to its component", () => {
    addStatus({ type: "success", message: "Sorted", icon: "file" })
    addStatus({ type: "success", message: "Moved", icon: "folder" })
    vi.advanceTimersByTime(SUCCESS_MS)
    expect(useStatusStore.getState().statuses.map(s => s.message)).toEqual(["Moved"])
  })

  it("dismisses one status, and clearStatus drops only the loading ones", () => {
    addStatus({ type: "loading", message: "Reading", icon: "file" })
    addStatus({ type: "error", message: "Failed", icon: "folder" })
    addStatus({ type: "info", message: "Hi", icon: "folder" })
    clearStatus()
    expect(useStatusStore.getState().statuses.map(s => s.message)).toEqual(["Hi", "Failed"])

    useStatusStore.getState().dismissStatus(useStatusStore.getState().statuses[0]!.id)
    expect(useStatusStore.getState().statuses.map(s => s.message)).toEqual(["Failed"])
  })
})
