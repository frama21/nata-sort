import { afterEach, describe, expect, it, vi } from "bun:test"
import { t } from "i18next"

import type { FolderPort } from "@/core/ports"
import { stubGlobal } from "@/test/globals"
import { droppedFolder, pickDirectory } from "../../folder-picker"

afterEach(() => {
  Reflect.deleteProperty(window, "showDirectoryPicker")
})

describe("pickDirectory", () => {
  it("asks the browser for a read-write project folder", async () => {
    const dir = { kind: "directory" } as unknown as FolderPort
    const picker = vi.fn(async () => dir)
    stubGlobal("showDirectoryPicker", picker)
    expect(await pickDirectory()).toBe(dir)
    expect(picker).toHaveBeenCalledWith({ id: "nata-project", mode: "readwrite" })
  })

  it("says so when the browser has no folder picker", async () => {
    await expect(pickDirectory()).rejects.toThrow(t("toast.browserUnsupported"))
  })
})

describe("droppedFolder", () => {
  const folder = (permission: PermissionState, requested: PermissionState = "granted") => ({
    kind: "directory",
    queryPermission: vi.fn(async () => permission),
    requestPermission: vi.fn(async () => requested)
  })
  const dropped = (handle: object | null) => Promise.resolve(handle as unknown as FileSystemHandle | null)

  it("returns a folder that is already writable without asking", async () => {
    const dir = folder("granted")
    expect(await droppedFolder(dropped(dir))).toBe(dir as unknown as FolderPort)
    expect(dir.requestPermission).not.toHaveBeenCalled()
  })

  it("asks for write access when it is not granted yet", async () => {
    const dir = folder("prompt")
    expect(await droppedFolder(dropped(dir))).toBe(dir as unknown as FolderPort)
    expect(dir.requestPermission).toHaveBeenCalledWith({ mode: "readwrite" })
  })

  it("refuses a folder whose access stays denied", async () => {
    await expect(droppedFolder(dropped(folder("prompt", "denied")))).rejects.toThrow(
      t("toast.recentPermissionDenied")
    )
  })

  it("refuses a handle that cannot be asked (no permission methods)", async () => {
    await expect(droppedFolder(dropped({ kind: "directory" }))).rejects.toThrow(t("toast.recentPermissionDenied"))
  })

  it.each([
    ["nothing", null],
    ["a file", { kind: "file" }]
  ])("refuses %s", async (_, handle) => {
    await expect(droppedFolder(dropped(handle))).rejects.toThrow(t("toast.dropNotFolder"))
  })
})
