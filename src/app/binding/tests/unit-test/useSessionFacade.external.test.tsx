import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import { beginSave, endSave, pendingSaves } from "@/core/project"
import { stubGetter, stubGlobal } from "@/test/globals"
import {
  DB_FILE,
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

/** Puts the count of writes in flight (what the session checks for unsaved changes) at `n`. */
const setPending = (n: number) => {
  while (pendingSaves() < n) beginSave()
  while (pendingSaves() > n) endSave()
}

let statuses: ReturnType<typeof recordStatuses>
beforeEach(() => {
  statuses = recordStatuses()
  silenceConsole()
  localStorage.clear()
  setPending(0)
})
afterEach(() => {
  statuses.stop()
  setPending(0)
  resetFakes()
})

const settle = () => act(async () => void (await new Promise(r => setTimeout(r, 40))))

const open = async (dir: FakeDir) => {
  stubGlobal("showDirectoryPicker", async () => asDir(dir))
  const view = renderHook(() => useSessionFacade())
  await act(async () => {
    await view.result.current.loadDirectory()
  })
  await settle()
  return view
}

const comeBack = async () => {
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"))
    await new Promise(r => setTimeout(r, 80))
  })
}

/** Someone else (a text editor, an AI agent) rewrites the project database. */
const rewriteDb = async (dir: FakeDir, over: Record<string, unknown>) => {
  const writable = await dir.files.get(DB_FILE)!.createWritable()
  await writable.write(dbJson({ folders: [folderRow("f1", "Keep", "1")], ...over }))
  await writable.close()
}

const project = async () => {
  const dir = makeProject(["a.jpg", "b.jpg", "c.jpg"])
  dir.addDir("Keep")
  dir.addFile(DB_FILE, dbJson({ folders: [folderRow("f1", "Keep", "1")] }))
  return { dir, view: await open(dir) }
}

describe("useSessionFacade: the project database changed outside NATA", () => {
  it("reads the project again in place, on the same photo and the selection that is still there", async () => {
    const { dir, view } = await project()
    act(() => view.result.current.goToIndex(1))
    act(() => view.result.current.toggleSelect(1))
    act(() => view.result.current.toggleSelect(2))
    dir.files.delete("c.jpg")
    await rewriteDb(dir, { sortedPhotos: { "a.jpg": "f1" }, moveMode: "cut", currentIndex: 0 })
    statuses.log.length = 0
    await comeBack()
    const r = view.result.current
    expect(r.sortedPhotos).toEqual({ "a.jpg": "f1" })
    expect(r.moveMode).toBe("cut")
    expect(r.photos.map(p => p.name)).toEqual(["a.jpg", "b.jpg"])
    expect(r.getCurrentPhoto()?.name).toBe("b.jpg")
    expect([...r.selectedKeys]).toEqual(["b.jpg"])
    expect(r.externalChange).toBe(false)
    expect(statuses.messages()).toContain("Project updated outside NATA")
    expect(statuses.messages()).not.toContain("Project loaded successfully")
  })

  it("goes to the first photo when the photo in view is gone", async () => {
    const { dir, view } = await project()
    act(() => view.result.current.goToIndex(2))
    dir.files.delete("c.jpg")
    await rewriteDb(dir, { currentIndex: 1 })
    await comeBack()
    expect(view.result.current.currentIndex).toBe(1)
  })

  it("asks which version to keep when NATA has a write in flight", async () => {
    const { dir, view } = await project()
    setPending(1)
    await rewriteDb(dir, { moveMode: "cut" })
    await comeBack()
    expect(view.result.current.externalChange).toBe(true)
    expect(view.result.current.moveMode).toBe("copy")
    // Asking once is enough.
    await comeBack()
    expect(view.result.current.externalChange).toBe(true)
  })

  it("takes the other version when the user chooses it", async () => {
    const { dir, view } = await project()
    setPending(1)
    await rewriteDb(dir, { moveMode: "cut" })
    await comeBack()
    setPending(0)
    await act(async () => view.result.current.reloadExternal())
    await settle()
    expect(view.result.current.externalChange).toBe(false)
    expect(view.result.current.moveMode).toBe("cut")
    expect(statuses.messages()).toContain("Project updated outside NATA")
  })

  it("keeps this version when the user chooses it, and the file on disk is no news afterwards", async () => {
    const { dir, view } = await project()
    setPending(1)
    await rewriteDb(dir, { moveMode: "cut" })
    await comeBack()
    await act(async () => view.result.current.keepMine())
    setPending(0)
    expect(view.result.current.externalChange).toBe(false)
    await comeBack()
    expect(view.result.current.moveMode).toBe("copy")
    expect(view.result.current.externalChange).toBe(false)
    // The next save replaces the file.
    await act(async () => view.result.current.setMoveMode("copy"))
    expect((await readDb(dir)).moveMode).toBe("copy")
  })

  it("does nothing when the database is unchanged, the window is hidden, or no project is open", async () => {
    const { dir, view } = await project()
    await comeBack()
    expect(statuses.messages()).not.toContain("Project updated outside NATA")
    await rewriteDb(dir, { moveMode: "cut" })
    stubGetter(document, "visibilityState", () => "hidden")
    await comeBack()
    expect(view.result.current.moveMode).toBe("copy")
    const closed = renderHook(() => useSessionFacade())
    await comeBack()
    expect(closed.result.current.photos).toEqual([])
    await act(async () => closed.result.current.reloadExternal())
    await act(async () => closed.result.current.keepMine())
    expect(closed.result.current.externalChange).toBe(false)
  })

  it("drops the check when the project was closed while it ran", async () => {
    const { dir, view } = await project()
    await rewriteDb(dir, { moveMode: "cut" })
    overrides.dbChangedOutside = (async () => {
      view.result.current.closeProject()
      return true
    }) as never
    await comeBack()
    expect(view.result.current.photos).toEqual([])
    expect(statuses.messages()).not.toContain("Project updated outside NATA")
  })
})
