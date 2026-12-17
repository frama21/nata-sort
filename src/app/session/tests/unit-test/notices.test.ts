import { afterEach, describe, expect, it } from "bun:test"

import { CoreError, configureCore, coreConfig, notify } from "@/core/ports"
import { beginSave, endSave, resetSaves } from "@/core/project"
import { useSaveStore } from "@/shared/stores/save.store"
import { useStatusStore } from "@/shared/stores/status.store"
import { installApp } from "../../install"
import { errorText, showNotice } from "../../notices"

afterEach(() => {
  useStatusStore.setState({ statuses: [] })
  useSaveStore.setState({ pending: 0 })
  resetSaves()
})

describe("showNotice", () => {
  it("turns a notice into a message in the UI language, with its icon", () => {
    showNotice({ kind: "success", code: "toast.dbCreated", icon: "db" })
    const [status] = useStatusStore.getState().statuses
    expect(status).toMatchObject({ type: "success", icon: "db" })
    expect(status.message).not.toBe("toast.dbCreated")
    expect(status.message.length).toBeGreaterThan(0)
  })

  it("passes the values for the text", () => {
    showNotice({ kind: "info", code: "toast.dbNewer", params: { n: 3 }, icon: "folder" })
    expect(useStatusStore.getState().statuses).toHaveLength(1)
  })

  it("translates the action a reserved shortcut key names before putting it in the message", () => {
    showNotice({
      kind: "error",
      code: "shortcut.reservedUsed",
      params: { action: "reserved.pick" },
      icon: "folder"
    })
    const message = useStatusStore.getState().statuses[0]!.message
    expect(message).not.toContain("reserved.pick")
    expect(message.length).toBeGreaterThan(10)
  })

  it("ends a busy state with a clear notice", () => {
    showNotice({ kind: "loading", code: "toast.dbCreated", icon: "file" })
    expect(useStatusStore.getState().statuses.some(s => s.type === "loading")).toBe(true)
    showNotice({ kind: "clear" })
    expect(useStatusStore.getState().statuses.some(s => s.type === "loading")).toBe(false)
  })
})

describe("errorText", () => {
  it("translates an engine error, and passes other errors and values through", () => {
    expect(errorText(new CoreError("toast.dbCreated"))).not.toBe("toast.dbCreated")
    expect(errorText(new CoreError("toast.dbNewer", { n: 1 }))).toBeTruthy()
    expect(errorText(new Error("boom"))).toBe("boom")
    expect(errorText("plain")).toBe("plain")
  })
})

describe("installApp", () => {
  it("wires notices, the language and the saves count into the engine", () => {
    installApp()
    notify({ kind: "success", code: "toast.dbCreated", icon: "db" })
    expect(useStatusStore.getState().statuses).toHaveLength(1)
    expect(typeof coreConfig().locale()).toBe("string")
    expect(coreConfig().appVersion).toMatch(/^\d+\.\d+\.\d+/)
    beginSave()
    expect(useSaveStore.getState().pending).toBe(1)
    endSave()
    expect(useSaveStore.getState().pending).toBe(0)
    configureCore({ locale: () => "id" })
    expect(coreConfig().locale()).toBe("id")
  })
})
