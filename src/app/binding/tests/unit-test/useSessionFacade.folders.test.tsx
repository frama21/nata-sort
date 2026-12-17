import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test"
import { stubGlobal } from "@/test/globals"
import { waitUntil } from "@/test/wait"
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
const { readCatalog } = await import("@/core/project")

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

const openWith = async (dir: FakeDir) => {
  stubGlobal("showDirectoryPicker", async () => asDir(dir))
  const view = renderHook(() => useSessionFacade())
  await act(async () => {
    await view.result.current.loadDirectory()
  })
  return view
}
const settle = () => act(async () => void (await new Promise(r => setTimeout(r, 30))))
const add = (view: Awaited<ReturnType<typeof openWith>>, name: string) =>
  act(async () => view.result.current.addFolder(name))

describe("useSessionFacade: adding a folder", () => {
  it("creates the directory, numbers the shortcut and saves it", async () => {
    const dir = makeProject(["a.jpg"])
    const view = await openWith(dir)
    let ok = false
    await act(async () => {
      ok = await view.result.current.addFolder("  Keep  ")
    })
    expect(ok).toBe(true)
    expect(dir.dirs.has("Keep")).toBe(true)
    expect(view.result.current.folders[0]).toMatchObject({ name: "Keep", shortcut: "1", color: "bg-folder-1" })
    expect((await readDb(dir)).folders.map((f: { name: string }) => f.name)).toEqual(["Keep"])
    expect(statuses.messages()).toContain('Folder "Keep" created')
  })

  it("names an unnamed folder after its number and stops numbering shortcuts after nine", async () => {
    const view = await openWith(makeProject(["a.jpg"]))
    for (let i = 0; i < 10; i++) await add(view, "")
    const folders = view.result.current.folders
    expect(folders[0].name).toBe("Folder 1")
    expect(folders[8].shortcut).toBe("9")
    expect(folders[9].shortcut).toBeNull()
  })

  it("needs an open project", async () => {
    const view = renderHook(() => useSessionFacade())
    let ok = true
    await act(async () => {
      ok = await view.result.current.addFolder("Keep")
    })
    expect(ok).toBe(false)
    expect(view.result.current.error).toBe("Pick a photo folder first")
  })

  it("rejects a name the file system would not take", async () => {
    const view = await openWith(makeProject(["a.jpg"]))
    let ok = true
    await act(async () => {
      ok = await view.result.current.addFolder("a/b")
    })
    expect(ok).toBe(false)
    expect(view.result.current.error).toContain("can’t contain")
    expect(view.result.current.folders).toEqual([])
  })

  it("rejects a name another sort folder already has, ignoring case", async () => {
    const view = await openWith(makeProject(["a.jpg"]))
    await add(view, "Keep")
    let ok = true
    await act(async () => {
      ok = await view.result.current.addFolder("keep")
    })
    expect(ok).toBe(false)
    expect(view.result.current.error).toBe('Folder "keep" already exists')
    expect(view.result.current.folders).toHaveLength(1)
  })

  it("never adopts a directory that is already in the project", async () => {
    const dir = makeProject(["a.jpg"])
    dir.addDir("Existing")
    const view = await openWith(dir)
    let ok = true
    await act(async () => {
      ok = await view.result.current.addFolder("Existing")
    })
    expect(ok).toBe(false)
    expect(view.result.current.error).toBe('A folder named "Existing" already exists in the project')
  })

  it("says so when the directory cannot be created", async () => {
    const dir = makeProject(["a.jpg"])
    const view = await openWith(dir)
    const real = dir.getDirectoryHandle.bind(dir)
    vi.spyOn(dir, "getDirectoryHandle").mockImplementation(async (name, options) => {
      if (options?.create) throw new Error("disk full")
      return real(name, options)
    })
    let ok = true
    await act(async () => {
      ok = await view.result.current.addFolder("Keep")
    })
    expect(ok).toBe(false)
    expect(view.result.current.error).toBe("Failed to create folder: disk full")
    expect(statuses.messages()).toContain("Failed to create folder")
  })

  it("reports an unknown failure that is not an Error", async () => {
    const dir = makeProject(["a.jpg"])
    const view = await openWith(dir)
    const real = dir.getDirectoryHandle.bind(dir)
    vi.spyOn(dir, "getDirectoryHandle").mockImplementation(async (name, options) => {
      if (options?.create) throw "weird"
      return real(name, options)
    })
    await add(view, "Keep")
    expect(view.result.current.error).toBe("Failed to create folder: Unknown error")
  })

  it("writes the folder's collection to the shared catalog once quick additions are over", async () => {
    const dir = makeProject(["a.jpg"])
    const view = await openWith(dir)
    await settle()
    await add(view, "One")
    await add(view, "Two")
    await waitUntil(async () => {
      const catalog = (await readCatalog(asDir(dir))).catalog
      expect(catalog?.collections.map(c => c.name).sort()).toEqual(["One", "Two"])
    })
  })
})

describe("useSessionFacade: shortcuts and colours", () => {
  const withFolder = async () => {
    const dir = makeProject(["a.jpg"])
    dir.addDir("Keep")
    dir.addDir("Other")
    dir.addFile(
      ".nata-sort-db.json",
      dbJson({ folders: [folderRow("f1", "Keep", "1"), folderRow("f2", "Other", "2")] })
    )
    const view = await openWith(dir)
    await settle()
    return { dir, view }
  }

  it("sets, normalises and clears a shortcut", async () => {
    const { dir, view } = await withFolder()
    await act(async () => view.result.current.setFolderShortcut("f1", "K"))
    expect(view.result.current.folders[0].shortcut).toBe("k")
    expect(statuses.messages()).toContain('Shortcut changed to "K"')
    expect((await readDb(dir)).folders[0].shortcut).toBe("k")
    await act(async () => view.result.current.setFolderShortcut("f1", null))
    expect(view.result.current.folders[0].shortcut).toBeNull()
    expect(statuses.messages()).toContain("Shortcut removed")
  })

  it("refuses a reserved key or one another folder has", async () => {
    const { view } = await withFolder()
    await act(async () => view.result.current.setFolderShortcut("f1", "u"))
    expect(view.result.current.error).toContain("already used")
    expect(view.result.current.folders[0].shortcut).toBe("1")
    await act(async () => view.result.current.setFolderShortcut("f1", "2"))
    expect(view.result.current.error).toBe('The "2" key is already used by folder "Other"')
  })

  it("ignores an unknown folder, and a closed project", async () => {
    const { view } = await withFolder()
    await act(async () => view.result.current.setFolderShortcut("nope", "k"))
    await act(async () => view.result.current.setFolderColor("nope", "bg-folder-2"))
    expect(view.result.current.folders.map(f => f.shortcut)).toEqual(["1", "2"])
    const closed = renderHook(() => useSessionFacade())
    await act(async () => closed.result.current.setFolderShortcut("f1", "k"))
    await act(async () => closed.result.current.setFolderColor("f1", "bg-folder-2"))
    expect(closed.result.current.folders).toEqual([])
  })

  it("tells the user when the shortcut could not be saved", async () => {
    const { view } = await withFolder()
    overrides.updateDatabaseFolders = (async () => {
      throw new Error("read-only")
    }) as never
    await act(async () => view.result.current.setFolderShortcut("f1", "k"))
    expect(statuses.messages()).toContain("Failed to save shortcut")
  })

  it("changes and saves a folder colour, falling back to a known one", async () => {
    const { dir, view } = await withFolder()
    await act(async () => view.result.current.setFolderColor("f1", "bg-folder-4"))
    expect(view.result.current.folders[0].color).toBe("bg-folder-4")
    expect((await readDb(dir)).folders[0].color).toBe("bg-folder-4")
    await act(async () => view.result.current.setFolderColor("f1", "not-a-colour"))
    expect(view.result.current.folders[0].color).toBe("bg-folder-8")
  })

  it("keeps the colour on screen and says so when saving it fails", async () => {
    const { view } = await withFolder()
    overrides.updateDatabaseFolders = (async () => {
      throw new Error("read-only")
    }) as never
    await act(async () => view.result.current.setFolderColor("f1", "bg-folder-4"))
    expect(view.result.current.folders[0].color).toBe("bg-folder-4")
    expect(statuses.messages()).toContain("Failed to save the folder color")
    expect(statuses.messages()).not.toContain("Failed to save shortcut")
  })
})

describe("useSessionFacade: removing a folder", () => {
  const withSorted = async (mode: "copy" | "cut") => {
    const dir = makeProject(["a.jpg", "b.jpg"])
    const keep = dir.addDir("Keep")
    dir.addFile(".nata-sort-db.json", dbJson({ moveMode: mode, folders: [folderRow("f1", "Keep", "1")] }))
    const view = await openWith(dir)
    await settle()
    return { dir, keep, view }
  }

  it("deletes the copies NATA made and the empty directory", async () => {
    const { dir, keep, view } = await withSorted("copy")
    await act(async () => view.result.current.assignPhotoToFolder(0, "f1"))
    expect(keep.files.has("a.jpg")).toBe(true)
    let ok = false
    await act(async () => {
      ok = await view.result.current.removeFolder("f1")
    })
    expect(ok).toBe(true)
    expect(dir.dirs.has("Keep")).toBe(false)
    expect(dir.files.has("a.jpg")).toBe(true)
    expect(view.result.current.folders).toEqual([])
    expect(view.result.current.sortedPhotos).toEqual({})
    expect(view.result.current.canUndo).toBe(false)
    expect(statuses.messages()).toContain('Folder "Keep" deleted')
  })

  it("puts cut photos back at the root and keeps pointing the catalog at them", async () => {
    const { dir, keep, view } = await withSorted("cut")
    await act(async () => view.result.current.assignPhotoToFolder(0, "f1"))
    const movedName = view.result.current.photos[0].name
    expect(dir.files.has(movedName)).toBe(false)
    expect(keep.files.has(movedName)).toBe(true)
    await act(async () => void (await view.result.current.removeFolder("f1")))
    await settle()
    expect(dir.files.has(movedName)).toBe(true)
    expect(dir.dirs.has("Keep")).toBe(false)
    const catalog = (await readCatalog(asDir(dir))).catalog!
    expect(Object.values(catalog.files).map(f => f.path)).toContain(movedName)
    expect(Object.values(catalog.files).map(f => f.path)).not.toContain(`Keep/${movedName}`)
  })

  it("leaves other content in the directory and says so", async () => {
    const { dir, keep, view } = await withSorted("copy")
    keep.addFile("notes.txt", "mine")
    await act(async () => void (await view.result.current.removeFolder("f1")))
    expect(dir.dirs.has("Keep")).toBe(true)
    expect(view.result.current.folders).toEqual([])
    expect(statuses.messages()).toContain('Folder "Keep" still holds 1 other items, so it was kept on disk')
  })

  it("treats a directory that is already gone as removed", async () => {
    const { dir, view } = await withSorted("copy")
    dir.dirs.delete("Keep")
    let ok = false
    await act(async () => {
      ok = await view.result.current.removeFolder("f1")
    })
    expect(ok).toBe(true)
    expect(statuses.messages()).toContain('Folder "Keep" deleted')
  })

  it("fails visibly for an unexpected error, and ignores an unknown folder or a closed project", async () => {
    const { dir, view } = await withSorted("copy")
    let ok = true
    await act(async () => {
      ok = await view.result.current.removeFolder("nope")
    })
    expect(ok).toBe(false)
    vi.spyOn(dir, "getDirectoryHandle").mockRejectedValue(new Error("busy"))
    await act(async () => {
      ok = await view.result.current.removeFolder("f1")
    })
    expect(ok).toBe(false)
    expect(view.result.current.error).toBe("Failed to delete folder: busy")
    expect(statuses.messages()).toContain("Failed to delete folder")
    vi.spyOn(dir, "getDirectoryHandle").mockRejectedValue("odd")
    await act(async () => void (await view.result.current.removeFolder("f1")))
    expect(view.result.current.error).toBe("Failed to delete folder: Unknown error")

    const closed = renderHook(() => useSessionFacade())
    await act(async () => {
      ok = await closed.result.current.removeFolder("f1")
    })
    expect(ok).toBe(false)
  })
})
