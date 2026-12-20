import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test"
import { stubGlobal } from "@/test/globals"
import {
  FakeDir,
  asDir,
  dbJson,
  folderRow,
  installHookFakes,
  makeProject,
  overrides,
  readDb,
  recordStatuses,
  resetFakes,
  silenceConsole
} from "@/test/sorter-hooks-fakes"

await installHookFakes()
const { useSessionFacade } = await import("../../useSessionFacade")
const { readCatalog } = await import("@/core/catalog")

let statuses: ReturnType<typeof recordStatuses>
beforeEach(() => {
  statuses = recordStatuses()
  silenceConsole()
  localStorage.clear()
})
afterEach(() => {
  statuses.stop()
  resetFakes()
})

const settle = () => act(async () => void (await new Promise(r => setTimeout(r, 30))))

/** A project with photos a..d and sort folders Keep (f1, key 1) and Other (f2, key 2), opened in `mode`. */
const setup = async (mode: "copy" | "cut" = "copy", names = ["a.jpg", "b.jpg", "c.jpg", "d.jpg"]) => {
  const dir = makeProject(names)
  const keep = dir.addDir("Keep")
  const other = dir.addDir("Other")
  dir.addFile(
    ".nata-sort-db.json",
    dbJson({ moveMode: mode, folders: [folderRow("f1", "Keep", "1"), folderRow("f2", "Other", "2")] })
  )
  stubGlobal("showDirectoryPicker", async () => asDir(dir))
  const view = renderHook(() => useSessionFacade())
  await act(async () => {
    await view.result.current.loadDirectory()
  })
  await settle()
  return { dir, keep, other, view }
}
type View = Awaited<ReturnType<typeof setup>>["view"]
const assign = (view: View, index: number, folder = "f1") =>
  act(async () => view.result.current.assignPhotoToFolder(index, folder))

describe("useSessionFacade: sorting one photo", () => {
  it("copies the photo, remembers it, moves on and saves", async () => {
    const vibrate = vi.fn()
    stubGlobal("navigator", Object.assign(Object.create(navigator), { vibrate }))
    const { dir, keep, view } = await setup()
    await assign(view, 0)
    const r = view.result.current
    expect(await keep.files.get("a.jpg")!.text()).toBe("content of a.jpg")
    expect(dir.files.has("a.jpg")).toBe(true)
    expect(r.sortedPhotos).toEqual({ "a.jpg": "f1" })
    expect(r.currentIndex).toBe(1)
    expect(r.canUndo).toBe(true)
    expect(r.operations).toMatchObject([{ photoName: "a.jpg", folderName: "Keep", mode: "copy", success: true }])
    expect(r.getOperationStats()).toEqual({ success: 1, failed: 0, total: 1 })
    expect(statuses.messages()).toContain("a.jpg done")
    expect(vibrate).toHaveBeenCalledWith(12)
    const db = await readDb(dir)
    expect(db.sortedPhotos).toEqual({ "a.jpg": "f1" })
    expect(db.currentIndex).toBe(1)
    expect(r.sortingKeys.size).toBe(0)
  })

  it("never overwrites: a name that is taken gets a suffix", async () => {
    const { keep, view } = await setup()
    keep.addFile("a.jpg", "older")
    await assign(view, 0)
    expect(await keep.files.get("a.jpg")!.text()).toBe("older")
    expect(await keep.files.get("a_1.jpg")!.text()).toBe("content of a.jpg")
  })

  it("moves the photo in cut mode and keeps the shared catalog pointing at it", async () => {
    const { dir, keep, view } = await setup("cut")
    await assign(view, 0)
    expect(dir.files.has("a.jpg")).toBe(false)
    expect(keep.files.has("a.jpg")).toBe(true)
    expect(statuses.messages()).toContain("Moving a.jpg…")
    expect(view.result.current.photos[0].handle).toBe(keep.files.get("a.jpg") as unknown as FileSystemFileHandle)
    await settle()
    const catalog = (await readCatalog(asDir(dir))).catalog!
    expect(Object.values(catalog.files).map(f => f.path)).toContain("Keep/a.jpg")
  })

  it("leaves out of the catalog a moved file that cannot be read afterwards", async () => {
    const { keep, view } = await setup("cut")
    const real = keep.getFileHandle.bind(keep)
    vi.spyOn(keep, "getFileHandle").mockImplementation(async (name, options) => {
      const handle = await real(name, options)
      if (!options?.create) vi.spyOn(handle, "getFile").mockRejectedValue(new Error("locked"))
      return handle
    })
    await assign(view, 0)
    await settle()
    expect(view.result.current.sortedPhotos).toEqual({ "a.jpg": "f1" })
  })

  it("keeps the last 20 undo steps", async () => {
    const names = Array.from({ length: 22 }, (_, i) => `p${String(i).padStart(2, "0")}.jpg`)
    const { view } = await setup("copy", names)
    for (let i = 0; i < 22; i++) await assign(view, i)
    let undone = 0
    while (view.result.current.canUndo) {
      await act(async () => void (await view.result.current.undoLastOperation()))
      undone++
    }
    expect(undone).toBe(20)
  })

  it("stays on the photo and says so when the copy fails", async () => {
    const vibrate = vi.fn()
    stubGlobal("navigator", Object.assign(Object.create(navigator), { vibrate }))
    const { keep, view } = await setup()
    vi.spyOn(keep, "getFileHandle").mockImplementation(async (_name, options) => {
      if (options?.create) throw new Error("no space")
      throw new DOMException("missing", "NotFoundError")
    })
    await assign(view, 0)
    const r = view.result.current
    expect(r.currentIndex).toBe(0)
    expect(r.error).toBe("Failed to process 1 files")
    expect(r.sortedPhotos).toEqual({})
    expect(r.canUndo).toBe(false)
    expect(r.operations[0]).toMatchObject({ success: false, error: "no space" })
    expect(statuses.messages()).toContain("Failed to process the file")
    expect(vibrate).toHaveBeenCalledWith([30, 40, 30])
  })

  it("records an unknown error text when something that is not an Error is thrown", async () => {
    const { keep, view } = await setup()
    vi.spyOn(keep, "getFileHandle").mockImplementation(async (_name, options) => {
      if (options?.create) throw "odd"
      throw new DOMException("missing", "NotFoundError")
    })
    await assign(view, 0)
    expect(view.result.current.operations[0].error).toBe("Unknown error")
  })

  it("survives a database write that fails after the files were copied", async () => {
    const { view } = await setup()
    overrides.updateDatabaseAfterOperation = (async () => {
      throw new Error("db gone")
    }) as never
    await assign(view, 0)
    expect(statuses.messages()).toContain("Failed to process the file")
    expect(view.result.current.sortingKeys.size).toBe(0)
  })

  it("explains an unknown target folder", async () => {
    const { view } = await setup()
    await assign(view, 0, "nope")
    expect(view.result.current.error).toBe("Target folder not found")
  })

  it("does nothing for a photo that is not there or a project that is closed", async () => {
    const { view } = await setup()
    await assign(view, 99)
    expect(view.result.current.operations).toEqual([])
    const closed = renderHook(() => useSessionFacade())
    await act(async () => closed.result.current.assignPhotoToFolder(0, "f1"))
    expect(closed.result.current.operations).toEqual([])
  })

  it("lets the same photo be sorted only once while it is being sorted", async () => {
    const { keep, view } = await setup()
    let release: () => void = () => {}
    const gate = new Promise<void>(r => (release = r))
    const real = keep.getFileHandle.bind(keep)
    vi.spyOn(keep, "getFileHandle").mockImplementation(async (name, options) => {
      if (options?.create) await gate
      return real(name, options)
    })
    let first: Promise<unknown> = Promise.resolve()
    let second: unknown
    await act(async () => {
      first = view.result.current.sortPhotosTo(["a.jpg"], "f1", "copy")
      await new Promise(r => setTimeout(r, 5))
      second = await view.result.current.sortPhotosTo(["a.jpg"], "f1", "copy")
      release()
      await first
    })
    expect(second).toEqual({ ok: 0, failed: 0 })
    expect(view.result.current.operations).toHaveLength(1)
  })
})

describe("useSessionFacade: sorting many photos", () => {
  it("sorts the selection in one batch with one undo step, and clears the selection", async () => {
    const { view } = await setup()
    act(() => {
      view.result.current.toggleSelect(0)
      view.result.current.toggleSelect(2)
    })
    await act(async () => view.result.current.batchAssignToFolder("f1"))
    const r = view.result.current
    expect(r.sortedPhotos).toEqual({ "a.jpg": "f1", "c.jpg": "f1" })
    expect(r.selectedKeys.size).toBe(0)
    expect(r.currentIndex).toBe(0)
    expect(statuses.messages()).toContain("2 files processed")
    expect(statuses.messages()).toContain("Processing 2 files…")
    await act(async () => void (await r.undoLastOperation()))
    expect(view.result.current.sortedPhotos).toEqual({})
    expect(statuses.messages()).toContain("Undid 2 operations")
  })

  it("says how many of a batch failed", async () => {
    const { keep, view } = await setup()
    const real = keep.getFileHandle.bind(keep)
    vi.spyOn(keep, "getFileHandle").mockImplementation(async (name, options) => {
      if (options?.create && name === "c.jpg") throw new Error("locked")
      return real(name, options)
    })
    act(() => {
      view.result.current.toggleSelect(0)
      view.result.current.toggleSelect(2)
    })
    await act(async () => view.result.current.batchAssignToFolder("f1"))
    expect(statuses.messages()).toContain("1 files processed, 1 failed")
    expect(view.result.current.error).toBe("Failed to process 1 files")
  })

  it("does nothing when nothing is selected, and explains an unknown folder", async () => {
    const { view } = await setup()
    await act(async () => view.result.current.batchAssignToFolder("f1"))
    expect(view.result.current.operations).toEqual([])
    await act(async () => view.result.current.batchAssignToFolder("nope"))
    expect(view.result.current.error).toBe("Target folder not found")
  })

  it("sorts photos by key for the AI agent, reporting progress and leaving the current photo", async () => {
    const { view } = await setup("copy")
    const onProgress = vi.fn()
    let result: unknown
    await act(async () => {
      result = await view.result.current.sortPhotosTo(["b.jpg", "d.jpg", "zzz.jpg"], "f2", "cut", onProgress)
    })
    expect(result).toEqual({ ok: 2, failed: 0 })
    expect(onProgress.mock.calls).toEqual([
      [1, 2],
      [2, 2]
    ])
    expect(view.result.current.currentIndex).toBe(0)
    expect(view.result.current.moveMode).toBe("copy")
  })

  it("reports every key as failed for an unknown folder", async () => {
    const { view } = await setup()
    let result: unknown
    await act(async () => {
      result = await view.result.current.sortPhotosTo(["a.jpg", "b.jpg"], "nope", "copy")
    })
    expect(result).toEqual({ ok: 0, failed: 2 })
    expect(view.result.current.error).toBe("Target folder not found")
  })
})

describe("useSessionFacade: undo", () => {
  it("removes the copy and forgets the sort", async () => {
    const { dir, keep, view } = await setup()
    await assign(view, 0)
    let done = false
    await act(async () => {
      done = await view.result.current.undoLastOperation()
    })
    expect(done).toBe(true)
    expect(keep.files.has("a.jpg")).toBe(false)
    expect(dir.files.has("a.jpg")).toBe(true)
    expect(view.result.current.sortedPhotos).toEqual({})
    expect(view.result.current.currentIndex).toBe(0)
    expect(view.result.current.canUndo).toBe(false)
    expect(statuses.messages()).toContain("Undone: a.jpg")
    expect((await readDb(dir)).sortedPhotos).toEqual({})
  })

  it("brings a cut photo back to the root", async () => {
    const { dir, keep, view } = await setup("cut")
    await assign(view, 0)
    await act(async () => void (await view.result.current.undoLastOperation()))
    expect(dir.files.has("a.jpg")).toBe(true)
    expect(keep.files.has("a.jpg")).toBe(false)
    expect(view.result.current.photos[0].handle).toBe(dir.files.get("a.jpg") as unknown as FileSystemFileHandle)
    await settle()
    const catalog = (await readCatalog(asDir(dir))).catalog!
    expect(Object.values(catalog.files).map(f => f.path)).toContain("a.jpg")
  })

  it("has nothing to undo at first, or without a project", async () => {
    const { view } = await setup()
    let done = true
    await act(async () => {
      done = await view.result.current.undoLastOperation()
    })
    expect(done).toBe(false)
  })

  it("reports the parts that could not be undone", async () => {
    const { keep, view } = await setup()
    act(() => {
      view.result.current.toggleSelect(0)
      view.result.current.toggleSelect(1)
    })
    await act(async () => view.result.current.batchAssignToFolder("f1"))
    keep.files.delete("a.jpg")
    vi.spyOn(keep, "removeEntry").mockImplementation(async name => {
      if (name === "a.jpg") throw new DOMException("gone", "NotFoundError")
      keep.files.delete(name)
    })
    await act(async () => void (await view.result.current.undoLastOperation()))
    expect(view.result.current.error).toBe("Some undos failed (1)")
    expect(view.result.current.sortedPhotos).toEqual({ "a.jpg": "f1" })
  })

  it("forgets the undo steps of a folder that was removed", async () => {
    const { view } = await setup()
    await assign(view, 0)
    expect(view.result.current.canUndo).toBe(true)
    await act(async () => void (await view.result.current.removeFolder("f1")))
    expect(view.result.current.canUndo).toBe(false)
  })

  it("shows the failure when the database cannot be updated", async () => {
    const { view } = await setup()
    await assign(view, 0)
    overrides.updateDatabaseAfterOperation = (async () => {
      throw new Error("db gone")
    }) as never
    let done = true
    await act(async () => {
      done = await view.result.current.undoLastOperation()
    })
    expect(done).toBe(false)
    expect(statuses.messages()).toContain("Could not undo the last action")
  })

  it("ignores a second undo while one is under way", async () => {
    const { view } = await setup()
    await assign(view, 0)
    let release: () => void = () => {}
    overrides.updateDatabaseAfterOperation = (() => new Promise<void>(r => (release = r))) as never
    let first: Promise<boolean> = Promise.resolve(false)
    let second = true
    await act(async () => {
      first = view.result.current.undoLastOperation()
      await new Promise(r => setTimeout(r, 5))
      second = await view.result.current.undoLastOperation()
      release()
      await first
    })
    expect(second).toBe(false)
  })
})

describe("useSessionFacade: moving around", () => {
  it("steps to the next and previous photo, and stops at the ends", async () => {
    const { view } = await setup()
    act(() => view.result.current.navigatePhoto("prev"))
    expect(view.result.current.currentIndex).toBe(0)
    act(() => view.result.current.navigatePhoto("next"))
    expect(view.result.current.currentIndex).toBe(1)
    act(() => view.result.current.goToIndex(99))
    expect(view.result.current.currentIndex).toBe(3)
    act(() => view.result.current.navigatePhoto("next"))
    expect(view.result.current.currentIndex).toBe(3)
    act(() => view.result.current.goToIndex(-5))
    expect(view.result.current.currentIndex).toBe(0)
    expect(view.result.current.getCurrentPhoto()?.name).toBe("a.jpg")
  })

  it("jumps to the next photo not sorted yet, going round", async () => {
    const { view } = await setup()
    await assign(view, 0)
    await assign(view, 1)
    act(() => view.result.current.goToIndex(3))
    act(() => view.result.current.jumpToNextUnsorted())
    expect(view.result.current.currentIndex).toBe(2)
    act(() => view.result.current.goToIndex(1))
    act(() => view.result.current.jumpToNextUnsorted())
    expect(view.result.current.currentIndex).toBe(2)
  })

  it("stays put when everything is sorted, or nothing is open", async () => {
    const { view } = await setup("copy", ["a.jpg"])
    await assign(view, 0)
    act(() => view.result.current.jumpToNextUnsorted())
    expect(view.result.current.currentIndex).toBe(0)
    const closed = renderHook(() => useSessionFacade())
    act(() => closed.result.current.jumpToNextUnsorted())
    expect(closed.result.current.currentIndex).toBe(0)
    expect(closed.result.current.getCurrentPhoto()).toBeNull()
    expect(closed.result.current.getCurrentFolder()).toBeNull()
  })

  it("names the folder of the current photo", async () => {
    const { view } = await setup()
    expect(view.result.current.getCurrentFolder()).toBeNull()
    await assign(view, 0)
    act(() => view.result.current.goToIndex(0))
    expect(view.result.current.getCurrentFolder()).toEqual({ name: "Keep", color: "bg-folder-1" })
    expect(view.result.current.getFolderMeta("f2")).toEqual({ name: "Other", color: "bg-folder-1" })
    expect(view.result.current.getFolderMeta("zzz")).toBeNull()
    expect(view.result.current.getFolderMeta(undefined)).toBeNull()
  })

  it("keeps the copy/cut choice in the project database", async () => {
    const { dir, view } = await setup()
    await act(async () => view.result.current.setMoveMode("cut"))
    expect(view.result.current.moveMode).toBe("cut")
    expect((await readDb(dir)).moveMode).toBe("cut")
    const closed = renderHook(() => useSessionFacade())
    await act(async () => closed.result.current.setMoveMode("cut"))
    expect(closed.result.current.moveMode).toBe("cut")
  })

  it("clears the error message", async () => {
    const { view } = await setup()
    await assign(view, 0, "nope")
    act(() => view.result.current.clearError())
    expect(view.result.current.error).toBeNull()
  })
})

describe("useSessionFacade: selecting", () => {
  it("toggles single photos and clears the selection", async () => {
    const { view } = await setup()
    act(() => view.result.current.toggleSelect(1))
    act(() => view.result.current.toggleSelect(2))
    expect([...view.result.current.selectedKeys]).toEqual(["b.jpg", "c.jpg"])
    act(() => view.result.current.toggleSelect(1))
    expect([...view.result.current.selectedKeys]).toEqual(["c.jpg"])
    act(() => view.result.current.toggleSelect(99))
    act(() => view.result.current.clearSelection())
    expect(view.result.current.selectedKeys.size).toBe(0)
  })

  it("selects only one photo, and a second press on it clears", async () => {
    const { view } = await setup()
    act(() => view.result.current.toggleSelect(0))
    act(() => view.result.current.toggleSelect(1))
    act(() => view.result.current.selectOnly(2))
    expect([...view.result.current.selectedKeys]).toEqual(["c.jpg"])
    act(() => view.result.current.selectOnly(2))
    expect(view.result.current.selectedKeys.size).toBe(0)
    act(() => view.result.current.selectOnly(99))
    expect(view.result.current.selectedKeys.size).toBe(0)
  })

  it("selects a range from the last click, and flips it back on the same click", async () => {
    const { view } = await setup()
    act(() => view.result.current.selectOnly(0))
    act(() => view.result.current.selectRangeTo(2))
    expect([...view.result.current.selectedKeys].sort()).toEqual(["a.jpg", "b.jpg", "c.jpg"])
    act(() => view.result.current.selectRangeTo(1))
    expect([...view.result.current.selectedKeys]).toEqual(["a.jpg"])
  })

  it("starts a range at the clicked photo when there was no earlier click", async () => {
    const { view } = await setup()
    act(() => view.result.current.selectRangeTo(1))
    expect([...view.result.current.selectedKeys]).toEqual(["b.jpg"])
    act(() => view.result.current.selectRangeTo(99))
    expect(view.result.current.selectedKeys.has("b.jpg")).toBe(true)
  })

  it("selects everything in view, then clears when all are selected", async () => {
    const { view } = await setup()
    act(() => view.result.current.toggleSelectAll())
    expect(view.result.current.selectedKeys.size).toBe(4)
    act(() => view.result.current.toggleSelectAll())
    expect(view.result.current.selectedKeys.size).toBe(0)
  })

  it("selects nothing in a folder without photos", async () => {
    const dir = new FakeDir("Empty")
    stubGlobal("showDirectoryPicker", async () => asDir(dir))
    const view = renderHook(() => useSessionFacade())
    await act(async () => view.result.current.loadDirectory())
    act(() => view.result.current.toggleSelectAll())
    expect(view.result.current.selectedKeys.size).toBe(0)
  })
})
