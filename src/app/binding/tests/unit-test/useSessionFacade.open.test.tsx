import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test"
import { stubGlobal } from "@/test/globals"
import { advanceTimers, waitUntil } from "@/test/wait"
import {
  FakeDir,
  asDir,
  captureDates,
  overrides,
  rawFails,
  recents,
  recordStatuses,
  resetFakes,
  installHookFakes,
  silenceConsole,
  makeProject,
  dbJson,
  readDb,
  folderRow,
  DB_FILE
} from "@/test/sorter-hooks-fakes"

await installHookFakes()
const { useSessionFacade } = await import("../../useSessionFacade")

const DB = DB_FILE
const project = makeProject
const dbState = dbJson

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

/** Renders the hook and opens the folder through the (stubbed) picker. */
const openWith = async (dir: FakeDir) => {
  stubGlobal("showDirectoryPicker", async () => asDir(dir))
  const view = renderHook(() => useSessionFacade())
  await act(async () => {
    await view.result.current.loadDirectory()
  })
  return view
}
const settle = () => act(async () => void (await new Promise(r => setTimeout(r, 30))))

describe("useSessionFacade: opening a folder", () => {
  it("lists photos oldest first by capture date, caches metadata, and remembers the project", async () => {
    const dir = project(["b.jpg", "a.jpg", "notes.txt", "c.jpg"])
    captureDates["b.jpg"] = "2024:05:01 10:00:00"
    captureDates["a.jpg"] = "2024:06:01 10:00:00"
    captureDates["c.jpg"] = "2024:01:01 10:00:00"
    const { result } = await openWith(dir)
    await settle()

    expect(result.current.photos.map(p => p.name)).toEqual(["c.jpg", "b.jpg", "a.jpg"])
    expect(result.current.projectName).toBe("Trip")
    expect(result.current.isLoading).toBe(false)
    expect(result.current.error).toBeNull()
    expect(result.current.projectId).toBe("recent-Trip")
    expect(recents.get("recent-Trip")?.photoCount).toBe(3)
    expect(result.current.metadataByKey.get("a.jpg")?.dateTaken).toBe("2024:06:01 10:00:00")
    expect(statuses.messages()).toContain("Project loaded successfully")
    expect((await readDb(dir)).metadataCache["c.jpg"].fileSize).toBeGreaterThan(0)
  })

  it("shows the name given in the recent list instead of the folder's", async () => {
    recents.set("recent-Trip", { id: "recent-Trip", name: "Bali", renamed: true, photoCount: 1, updatedAt: 1 })
    const { result } = await openWith(project(["a.jpg"]))
    await settle()
    expect(result.current.projectName).toBe("Bali")
  })

  it("keeps the folder's name when the saved project has none of its own, or saving the recent entry fails", async () => {
    overrides.saveRecentProject = (async () => undefined) as never
    const { result } = await openWith(project(["a.jpg"]))
    await settle()
    expect(result.current.projectName).toBe("Trip")
    expect(result.current.projectId).toBeNull()
  })

  it("keeps the name when the recent entry is not renamed or is already gone", async () => {
    overrides.getRecentProject = (async () => undefined) as never
    const { result } = await openWith(project(["a.jpg"]))
    await settle()
    expect(result.current.projectId).toBe("recent-Trip")
    expect(result.current.projectName).toBe("Trip")
  })

  it("explains when the browser has no folder picker", async () => {
    stubGlobal("showDirectoryPicker", undefined)
    delete (window as unknown as Record<string, unknown>).showDirectoryPicker
    const view = renderHook(() => useSessionFacade())
    await act(async () => {
      await view.result.current.loadDirectory()
    })
    expect(view.result.current.error).toBe("Your browser does not support the File System Access API")
    expect(statuses.messages()).toContain("Failed to load project")
    expect(view.result.current.isLoading).toBe(false)
  })

  it("stays quiet when the user cancels the picker", async () => {
    stubGlobal("showDirectoryPicker", async () => {
      throw new DOMException("cancelled", "AbortError")
    })
    const view = renderHook(() => useSessionFacade())
    await act(async () => {
      await view.result.current.loadDirectory()
    })
    expect(view.result.current.error).toBeNull()
    expect(statuses.messages()).not.toContain("Failed to load project")
  })

  it("says why a folder without photos opens nothing", async () => {
    const { result } = await openWith(project(["readme.txt"], "Docs"))
    expect(result.current.photos).toEqual([])
    expect(result.current.error).toBe(
      'No supported photos found in "Docs". Choose a folder that contains photos or videos.'
    )
    expect(recents.size).toBe(0)
  })

  it("skips a file that cannot be read and says how many", async () => {
    const dir = project(["a.jpg", "b.jpg"])
    vi.spyOn(dir.files.get("b.jpg")!, "getFile").mockRejectedValue(new Error("locked"))
    const { result } = await openWith(dir)
    expect(result.current.photos.map(p => p.name)).toEqual(["a.jpg"])
    expect(statuses.messages()).toContain("1 files could not be read and were skipped")
  })

  it("opens even when a photo's date cannot be read, and orders it by its modification time", async () => {
    const dir = project(["a.jpg", "b.jpg"])
    overrides.extractMetadata = (async (file: File) => {
      if (file.name === "a.jpg") throw new Error("corrupt header")
      return { fileSize: file.size, megapixels: 1, dimensions: { width: 1, height: 1 }, isVideo: false }
    }) as never
    const { result } = await openWith(dir)
    await settle()
    expect(result.current.photos.map(p => p.name)).toEqual(["a.jpg", "b.jpg"])
    expect(result.current.metadataByKey.has("a.jpg")).toBe(false)
  })

  it("reports progress while it reads many photo dates", async () => {
    const dir = project(Array.from({ length: 10 }, (_, i) => `p${i}.jpg`))
    await openWith(dir)
    expect(statuses.messages()).toContain("Reading photo dates 8/10…")
    expect(statuses.messages()).toContain("Reading photo dates 10/10…")
  })

  it("uses the cached metadata of the project database without reading the photos again", async () => {
    const dir = project(["a.jpg"])
    const cached = { fileSize: 5, megapixels: 9, dimensions: { width: 3, height: 3 }, isVideo: false }
    dir.addFile(DB, dbState({ metadataCache: { "a.jpg": cached } }))
    const extract = vi.fn()
    overrides.extractMetadata = extract as never
    const { result } = await openWith(dir)
    expect(extract).not.toHaveBeenCalled()
    expect(result.current.metadataByKey.get("a.jpg")).toEqual(cached)
  })

  it("turns a video without cache into a placeholder flagged as video", async () => {
    overrides.extractMetadata = (async () => {
      throw new Error("no mediainfo")
    }) as never
    const { result } = await openWith(project(["clip.mp4"]))
    expect(result.current.photos[0].metadata.isVideo).toBe(true)
  })

  it("restores the saved state: folders, sorted photos, mode, position and the operation log", async () => {
    const dir = project(["a.jpg", "b.jpg"])
    dir.addDir("Keep")
    const op = {
      photoName: "a.jpg",
      folderId: "f1",
      folderName: "Keep",
      mode: "copy" as const,
      success: true,
      timestamp: 1
    }
    dir.addFile(
      DB,
      dbState({
        folders: [folderRow("f1", "Keep", "1"), folderRow("f2", "Gone", "2"), folderRow("f3", "Lost", "p")],
        sortedPhotos: { "a.jpg": "f1", "b.jpg": "f2" },
        moveMode: "cut",
        currentIndex: 99,
        operations: [op]
      })
    )
    dir.addDir("Lost")
    const { result } = await openWith(dir)
    await settle()

    expect(result.current.folders.map(f => [f.name, f.shortcut])).toEqual([
      ["Keep", "1"],
      ["Lost", null]
    ])
    expect(result.current.sortedPhotos).toEqual({ "a.jpg": "f1" })
    expect(result.current.moveMode).toBe("cut")
    expect(result.current.currentIndex).toBe(1)
    expect(result.current.operations).toEqual([op])
    expect(result.current.getOperationStats()).toEqual({ success: 1, failed: 0, total: 1 })
    expect(statuses.messages()).toContain("Folder Gone not found, skipped")
    expect(statuses.messages()).toContain("P and X now belong to the catalog. Choose a new shortcut for: Lost.")
    expect((await readDb(dir)).folders.find((f: { id: string }) => f.id === "f3").shortcut).toBeNull()
  })

  it("replaces the previous project when another folder is opened", async () => {
    const view = await openWith(project(["a.jpg"], "One"))
    stubGlobal("showDirectoryPicker", async () => asDir(project(["z.jpg"], "Two")))
    await act(async () => {
      await view.result.current.loadDirectory()
    })
    expect(view.result.current.projectName).toBe("Two")
    expect(view.result.current.photos.map(p => p.name)).toEqual(["z.jpg"])
  })
})

describe("useSessionFacade: opening from the recent list or a drop", () => {
  const recent = (dir: FakeDir, extra: Record<string, unknown> = {}) =>
    recents.set("r1", { id: "r1", name: dir.name, photoCount: 1, updatedAt: 1, handle: dir, ...extra })

  it("reopens a recent project whose folder is still granted", async () => {
    const dir = project(["a.jpg"], "Old")
    recent(dir)
    const view = renderHook(() => useSessionFacade())
    await act(async () => {
      await view.result.current.openRecentProject("r1")
    })
    expect(view.result.current.projectName).toBe("Old")
    expect(view.result.current.photos).toHaveLength(1)
  })

  it("asks for access again when the stored handle lost it", async () => {
    const dir = project(["a.jpg"], "Old")
    dir.permission = "prompt"
    recent(dir)
    const view = renderHook(() => useSessionFacade())
    await act(async () => {
      await view.result.current.openRecentProject("r1")
    })
    expect(view.result.current.photos).toHaveLength(1)
  })

  it("does not open it when access is refused", async () => {
    const dir = project(["a.jpg"], "Old")
    dir.permission = "prompt"
    dir.requested = "denied"
    recent(dir)
    const view = renderHook(() => useSessionFacade())
    await act(async () => {
      await view.result.current.openRecentProject("r1")
    })
    expect(view.result.current.error).toBe("Access to the folder was not granted.")
    expect(view.result.current.photos).toEqual([])
  })

  it("reports a project that is no longer in the list", async () => {
    const view = renderHook(() => useSessionFacade())
    await act(async () => {
      await view.result.current.openRecentProject("nope")
    })
    expect(view.result.current.error).toBe("That project is no longer in the recent list.")
  })

  it("opens a dropped folder, asking for write access when needed", async () => {
    const dir = project(["a.jpg"], "Dropped")
    dir.permission = "prompt"
    const view = renderHook(() => useSessionFacade())
    await act(async () => {
      await view.result.current.openDroppedFolder(Promise.resolve(asDir(dir)))
    })
    expect(view.result.current.projectName).toBe("Dropped")
  })

  it("opens a dropped folder that is already granted without asking", async () => {
    const dir = project(["a.jpg"], "Dropped")
    const ask = vi.spyOn(dir, "requestPermission")
    const view = renderHook(() => useSessionFacade())
    await act(async () => {
      await view.result.current.openDroppedFolder(Promise.resolve(asDir(dir)))
    })
    expect(ask).not.toHaveBeenCalled()
    expect(view.result.current.photos).toHaveLength(1)
  })

  it("refuses a dropped file and a dropped folder that stays locked", async () => {
    const view = renderHook(() => useSessionFacade())
    await act(async () => {
      await view.result.current.openDroppedFolder(Promise.resolve(null))
    })
    expect(view.result.current.error).toBe("Drop a folder, not a file.")
    await act(async () => {
      await view.result.current.openDroppedFolder(
        Promise.resolve({ kind: "file", name: "a.jpg" } as FileSystemHandle)
      )
    })
    expect(view.result.current.error).toBe("Drop a folder, not a file.")

    const locked = project(["a.jpg"])
    locked.permission = "prompt"
    locked.requested = "denied"
    await act(async () => {
      await view.result.current.openDroppedFolder(Promise.resolve(asDir(locked)))
    })
    expect(view.result.current.error).toBe("Access to the folder was not granted.")
  })
})

describe("useSessionFacade: closing", () => {
  it("clears everything and keeps the recent entry up to date", async () => {
    const view = await openWith(project(["a.jpg", "b.jpg"]))
    await settle()
    recents.clear()
    await act(async () => {
      view.result.current.toggleSelect(0)
      view.result.current.closeProject()
    })
    const r = view.result.current
    expect(r.photos).toEqual([])
    expect(r.projectName).toBeNull()
    expect(r.projectId).toBeNull()
    expect(r.selectedKeys.size).toBe(0)
    expect(r.getRootHandle()).toBeNull()
    expect(recents.get("recent-Trip")?.photoCount).toBe(2)
  })

  it("closing with no project open does nothing harmful", async () => {
    const view = renderHook(() => useSessionFacade())
    act(() => view.result.current.closeProject())
    expect(view.result.current.photos).toEqual([])
    expect(recents.size).toBe(0)
  })
})

describe("useSessionFacade: lazy metadata", () => {
  it("fills in the metadata of the photos around the current one when the scan missed them", async () => {
    const dir = project(["a.jpg", "b.jpg", "c.jpg"])
    let failing = true
    overrides.extractMetadata = (async (file: File) => {
      if (failing) throw new Error("scan failed")
      return { fileSize: file.size, megapixels: 3, dimensions: { width: 4, height: 3 }, isVideo: false }
    }) as never
    const view = await openWith(dir)
    await settle()
    expect(view.result.current.metadataByKey.size).toBe(0)

    failing = false
    act(() => view.result.current.goToIndex(1))
    await waitUntil(() => expect(view.result.current.metadataByKey.size).toBe(3))
    // Written to the project database once the debounce ends (or the page closes).
    view.unmount()
    await waitUntil(async () => expect(Object.keys((await readDb(dir)).metadataCache)).toHaveLength(3))
  })

  it("survives a failing read and tries again when the user moves on", async () => {
    const dir = project(["a.jpg", "b.jpg"])
    let calls = 0
    overrides.extractMetadata = (async () => {
      calls++
      throw new Error("never works")
    }) as never
    const view = await openWith(dir)
    await settle()
    const afterOpen = calls
    act(() => view.result.current.goToIndex(1))
    await settle()
    expect(calls).toBeGreaterThan(afterOpen)
    expect(view.result.current.metadataByKey.size).toBe(0)
  })

  it("reads a RAW photo once more with the deep reader when its size came from the thumbnail", async () => {
    const dir = project(["a.cr2"])
    const calls: boolean[] = []
    overrides.extractMetadata = (async (file: File, deep?: boolean) => {
      calls.push(Boolean(deep))
      return {
        fileSize: file.size,
        megapixels: deep ? 24 : 0,
        dimensions: { width: deep ? 6000 : 160, height: deep ? 4000 : 120 },
        isVideo: false
      }
    }) as never
    const view = await openWith(dir)
    await waitUntil(() => expect(view.result.current.metadataByKey.get("a.cr2")?.megapixels).toBe(24))
    expect(calls).toEqual([false, true])
  })

  it("ignores a read that finishes after the user moved on", async () => {
    const dir = project(["a.jpg", "b.jpg"])
    let release: () => void = () => {}
    let slow = false
    overrides.extractMetadata = (async (file: File) => {
      if (slow) await new Promise<void>(r => (release = r))
      else throw new Error("scan")
      return { fileSize: file.size, megapixels: 1, dimensions: { width: 1, height: 1 }, isVideo: false }
    }) as never
    const view = await openWith(dir)
    await settle()
    slow = true
    act(() => view.result.current.goToIndex(1))
    await settle()
    view.unmount()
    release()
    await settle()
    expect(view.result.current.metadataByKey.size).toBe(0)
  })
})

describe("useSessionFacade: RAW previews", () => {
  it("decodes the RAW photo in view and the thumbnails of all RAW photos", async () => {
    const view = await openWith(project(["a.cr2", "b.nef", "c.jpg", "d.arw"]))
    await waitUntil(() => expect(view.result.current.rawThumbUrls.size).toBe(3))
    const [first] = view.result.current.photos
    await waitUntil(() =>
      expect(view.result.current.rawPreviewUrls.get(first.key)).toBe(`blob:preview-${first.name}`)
    )
    expect(view.result.current.isDecodingRaw).toBe(false)
  })

  it("lets a RAW without an embedded thumbnail go, and a failing thumbnail decode too", async () => {
    rawFails.thumb.add("b.nef")
    const view = await openWith(project(["a.cr2", "b.nef", "nothumb.arw"]))
    await waitUntil(() => expect(view.result.current.rawThumbUrls.size).toBe(1))
    expect([...view.result.current.rawThumbUrls.keys()]).toEqual(["a.cr2"])
  })

  it("offers a retry for a RAW preview that could not be decoded", async () => {
    rawFails.preview.add("a.cr2")
    const view = await openWith(project(["a.cr2"]))
    await waitUntil(() => expect([...view.result.current.rawFailedKeys]).toEqual(["a.cr2"]))
    rawFails.preview.clear()
    act(() => view.result.current.retryRawDecode("a.cr2"))
    await waitUntil(() => expect(view.result.current.rawPreviewUrls.has("a.cr2")).toBe(true))
    expect(view.result.current.rawFailedKeys.size).toBe(0)
  })

  it("treats a decoder that throws as a failed preview", async () => {
    rawFails.previewThrows.add("a.cr2")
    const view = await openWith(project(["a.cr2"]))
    await waitUntil(() => expect([...view.result.current.rawFailedKeys]).toEqual(["a.cr2"]))
  })

  it("does not decode the same RAW preview again when going back to it", async () => {
    const decode = vi.fn(async () => ({ url: "blob:x", sharp: true }))
    overrides.decodeRawImage = decode as never
    const view = await openWith(project(["a.cr2", "b.jpg"]))
    await waitUntil(() => expect(view.result.current.rawPreviewUrls.size).toBe(1))
    act(() => view.result.current.goToIndex(1))
    act(() => view.result.current.goToIndex(0))
    await settle()
    expect(decode).toHaveBeenCalledTimes(1)
  })

  it("revokes the blob URLs of a closed project", async () => {
    const revoke = vi.spyOn(URL, "revokeObjectURL")
    const view = await openWith(project(["a.cr2"]))
    await waitUntil(() => expect(view.result.current.rawThumbUrls.size).toBe(1))
    act(() => view.result.current.closeProject())
    expect(revoke).toHaveBeenCalledWith("blob:thumb-a.cr2")
    expect(view.result.current.rawThumbUrls.size).toBe(0)
  })

  it("revokes a thumbnail that arrives after the project closed", async () => {
    const revoke = vi.spyOn(URL, "revokeObjectURL")
    let release: (url: string) => void = () => {}
    overrides.decodeRawThumbnail = (() => new Promise<string>(r => (release = r))) as never
    const view = await openWith(project(["a.cr2"]))
    await settle()
    view.unmount()
    release("blob:late")
    await settle()
    expect(revoke).toHaveBeenCalledWith("blob:late")
  })

  it("recreates the preview URL of a photo after an image error", async () => {
    const view = await openWith(project(["a.jpg", "b.cr2"]))
    const before = view.result.current.photos[0]
    act(() => view.result.current.recreatePreviewUrl(before.key))
    expect(view.result.current.photos[0]).not.toBe(before)
    const raw = view.result.current.photos[1]
    act(() => view.result.current.recreatePreviewUrl(raw.key))
    expect(view.result.current.photos[1]).toBe(raw)
  })
})

describe("useSessionFacade: RAW preload", () => {
  type Answer = { url: string; sharp: boolean } | null
  interface Call {
    name: string
    full: boolean
    answer: (result: Answer) => void
    fail: (error: Error) => void
  }
  let calls: Call[]
  let answered: number

  /** Replaces the RAW decoder by one the test answers by hand, call by call. */
  const control = () => {
    calls = []
    answered = 0
    overrides.decodeRawImage = ((file: File, opts?: { full?: boolean }) =>
      new Promise<Answer>((answer, fail) =>
        calls.push({ name: file.name, full: Boolean(opts?.full), answer, fail })
      )) as never
  }
  const turn = () => act(async () => void (await new Promise(r => setImmediate(r))))
  /** Answers the oldest unanswered call (a sharp embedded preview unless told otherwise). */
  const release = async (sharp = true, result?: Answer) => {
    const call = calls[answered++]
    await act(async () => {
      call.answer(
        result === undefined ? { url: `blob:${call.full ? "full" : "emb"}-${call.name}`, sharp } : result
      )
      for (let i = 0; i < 5; i++) await new Promise(r => setImmediate(r))
    })
  }
  const started = () => calls.map(c => `${c.name}${c.full ? "+" : ""}`)
  const names = (n: number) => Array.from({ length: n }, (_, i) => `${String.fromCharCode(97 + i)}.cr2`)
  // Far apart: the previews of photos more than 12 places from the one in view are let go.
  const many = Array.from({ length: 40 }, (_, i) => `p${i}.cr2`)
  const go = (view: Awaited<ReturnType<typeof openWith>>, index: number) =>
    act(async () => {
      view.result.current.goToIndex(index)
      await new Promise(r => setImmediate(r))
    })

  it("decodes the photo in view first, then one neighbour at a time", async () => {
    control()
    const view = await openWith(project(names(6)))
    await turn()
    expect(started()).toEqual(["a.cr2"]) // no neighbour starts while the photo in view has no preview
    expect(view.result.current.isDecodingRaw).toBe(true)
    await release() // a: b follows
    expect(started()).toEqual(["a.cr2", "b.cr2"])
    expect(view.result.current.isDecodingRaw).toBe(false) // a neighbour is no spinner
    await release() // b: c follows
    await release() // c: d follows
    await release()
    // [current, +1, +2, +3]: e and f are out of the window.
    expect(started()).toEqual(["a.cr2", "b.cr2", "c.cr2", "d.cr2"])
    expect([...view.result.current.rawPreviewUrls.keys()]).toEqual(["a.cr2", "b.cr2", "c.cr2", "d.cr2"])
    expect(view.result.current.rawPreviewUrls.get("d.cr2")).toBe("blob:emb-d.cr2")
  })

  it("follows the direction of travel and decodes the new current photo before the rest", async () => {
    control()
    const view = await openWith(project(names(6)))
    await turn()
    await go(view, 4)
    await act(async () => {
      view.result.current.navigatePhoto("prev")
      await new Promise(r => setImmediate(r))
    })
    await act(async () => {
      view.result.current.navigatePhoto("prev")
      await new Promise(r => setImmediate(r))
    })
    expect(view.result.current.currentIndex).toBe(2)
    expect(started()).toEqual(["a.cr2"]) // the lane is still busy with the old photo in view
    await release() // a: the lane takes the photo in view now, no neighbour before it is done
    expect(started()).toEqual(["a.cr2", "c.cr2"])
    await release() // c: the neighbours follow
    await release()
    await release()
    // Facing back at c: [c, b, d, a] minus a and c, which are done.
    expect(started()).toEqual(["a.cr2", "c.cr2", "b.cr2", "d.cr2"])
  })

  it("keeps the result of a photo that is still in the window after a move", async () => {
    control()
    const revoke = vi.spyOn(URL, "revokeObjectURL")
    const view = await openWith(project(names(6)))
    await turn()
    await go(view, 1)
    await release()
    expect(view.result.current.rawPreviewUrls.get("a.cr2")).toBe("blob:emb-a.cr2")
    expect(revoke).not.toHaveBeenCalledWith("blob:emb-a.cr2")
  })

  it("revokes, and does not keep, the result of a photo that left the window", async () => {
    control()
    const revoke = vi.spyOn(URL, "revokeObjectURL")
    const view = await openWith(project(many))
    await turn()
    await go(view, 39)
    await release() // p0
    expect(revoke).toHaveBeenCalledWith("blob:emb-p0.cr2")
    expect(view.result.current.rawPreviewUrls.has("p0.cr2")).toBe(false)
    // It is not started again, and the new window follows: the photo in view, then the one behind it.
    await release() // p39
    await release() // p38
    expect(started()).toEqual(["p0.cr2", "p39.cr2", "p38.cr2"])
  })

  it("starts no neighbour of the new position after a far jump before the target's preview arrives", async () => {
    control()
    const view = await openWith(project(many))
    await turn()
    await release() // p0: p1 follows
    await go(view, 39)
    expect(started()).toEqual(["p0.cr2", "p1.cr2", "p39.cr2"]) // the old neighbour cannot be cancelled
    await release() // p1: the pump must not start anything for the old or the new position
    await turn()
    expect(started()).toEqual(["p0.cr2", "p1.cr2", "p39.cr2"])
    await release() // p39: its neighbour follows
    expect(started()).toEqual(["p0.cr2", "p1.cr2", "p39.cr2", "p38.cr2"])
    expect(view.result.current.rawPreviewUrls.has("p39.cr2")).toBe(true)
  })

  it("releases the neighbours when the photo in view fails", async () => {
    control()
    const view = await openWith(project(names(3)))
    await turn()
    expect(started()).toEqual(["a.cr2"])
    await act(async () => {
      calls[0].fail(new Error("boom"))
      for (let i = 0; i < 5; i++) await new Promise(r => setImmediate(r))
    })
    expect([...view.result.current.rawFailedKeys]).toEqual(["a.cr2"])
    expect(started()).toEqual(["a.cr2", "b.cr2"])
  })

  it("does not hold the neighbours back while a photo that is not a RAW is in view", async () => {
    control()
    await openWith(project(["a.jpg", "b.cr2", "c.cr2"]))
    await turn()
    expect(started()).toEqual(["b.cr2"])
    await release()
    expect(started()).toEqual(["b.cr2", "c.cr2"])
  })

  describe("previews outside the window", () => {
    const decodeFour = async () => {
      control()
      const view = await openWith(project(many))
      await turn()
      for (let i = 0; i < 4; i++) await release()
      expect([...view.result.current.rawPreviewUrls.keys()]).toEqual(["p0.cr2", "p1.cr2", "p2.cr2", "p3.cr2"])
      return view
    }

    it("revokes and forgets every preview after a far jump, and decodes them again on the way back", async () => {
      const revoke = vi.spyOn(URL, "revokeObjectURL")
      const view = await decodeFour()
      await go(view, 39)
      for (const n of [0, 1, 2, 3]) expect(revoke).toHaveBeenCalledWith(`blob:emb-p${n}.cr2`)
      expect(view.result.current.rawPreviewUrls.size).toBe(0)
      await go(view, 0) // the photos of the far end are still in flight: their results are let go on arrival
      for (let i = 0; i < 12 && !view.result.current.rawPreviewUrls.has("p0.cr2"); i++) {
        if (answered < calls.length) await release()
        else await turn()
      }
      expect(started().slice(0, 4)).toEqual(["p0.cr2", "p1.cr2", "p2.cr2", "p3.cr2"])
      expect(started()).toContain("p39.cr2")
      expect(view.result.current.rawPreviewUrls.get("p0.cr2")).toBe("blob:emb-p0.cr2")
    })

    it("keeps the photos within 12 places of the one in view, and lets go of the ones further away", async () => {
      const revoke = vi.spyOn(URL, "revokeObjectURL")
      const view = await decodeFour()
      await go(view, 1)
      expect(revoke).not.toHaveBeenCalled()
      await go(view, 13)
      // p0 is 13 places away; p1, p2 and p3 are within 12.
      expect(revoke).toHaveBeenCalledWith("blob:emb-p0.cr2")
      expect(revoke).not.toHaveBeenCalledWith("blob:emb-p1.cr2")
      expect([...view.result.current.rawPreviewUrls.keys()]).toEqual(["p1.cr2", "p2.cr2", "p3.cr2"])
    })
  })

  it("does nothing for a project that closed while a photo was decoding", async () => {
    control()
    const revoke = vi.spyOn(URL, "revokeObjectURL")
    const view = await openWith(project(names(2)))
    await turn()
    act(() => view.result.current.closeProject())
    await release()
    expect(revoke).toHaveBeenCalledWith("blob:emb-a.cr2")
    expect(view.result.current.rawPreviewUrls.size).toBe(0)
    expect(started()).toEqual(["a.cr2"])
  })

  describe("full decode", () => {
    afterEach(() => vi.useRealTimers())

    it("runs once, after 250 ms in view, and only for a preview that is not sharp", async () => {
      control()
      const view = await openWith(project(names(3)))
      await turn()
      vi.useFakeTimers()
      await release(false) // a: small preview
      await advanceTimers(200)
      expect(started()).toEqual(["a.cr2", "b.cr2"])
      await advanceTimers(100)
      expect(started()).toEqual(["a.cr2", "b.cr2", "a.cr2+"])
      expect(view.result.current.isDecodingRaw).toBe(true)
      await release(true) // b (sharp)
      await release() // a, full
      expect(view.result.current.rawPreviewUrls.get("a.cr2")).toBe("blob:full-a.cr2")
      expect(view.result.current.isDecodingRaw).toBe(false)
      await release() // c
      // Back and forth: no second full decode of a, none for the sharp b.
      await act(async () => {
        view.result.current.goToIndex(1)
        await advanceTimers(400)
        view.result.current.goToIndex(0)
        await advanceTimers(400)
      })
      expect(started().filter(n => n.endsWith("+"))).toEqual(["a.cr2+"])
    })

    it("does not run while the user keeps moving", async () => {
      control()
      const view = await openWith(project(names(4)))
      await turn()
      vi.useFakeTimers()
      await release(false)
      for (const to of [1, 2, 1, 0, 1, 2]) {
        await act(async () => {
          view.result.current.goToIndex(to)
          await advanceTimers(100)
        })
      }
      expect(started().some(n => n.endsWith("+"))).toBe(false)
    })

    it("revokes the old preview when the full one replaces it", async () => {
      control()
      const revoke = vi.spyOn(URL, "revokeObjectURL")
      await openWith(project(names(1)))
      await turn()
      vi.useFakeTimers()
      await release(false)
      await advanceTimers(260)
      await release()
      expect(revoke).toHaveBeenCalledWith("blob:emb-a.cr2")
    })

    it("tries the full decode for a RAW without an embedded preview, and fails it when that fails too", async () => {
      control()
      const view = await openWith(project(names(1)))
      await turn()
      vi.useFakeTimers()
      await release(true, null)
      expect(view.result.current.rawFailedKeys.size).toBe(0)
      await advanceTimers(260)
      expect(started()).toEqual(["a.cr2", "a.cr2+"])
      await release(true, null)
      expect([...view.result.current.rawFailedKeys]).toEqual(["a.cr2"])
      // Retrying starts over with the embedded preview.
      act(() => view.result.current.retryRawDecode("a.cr2"))
      await turn()
      expect(started()).toEqual(["a.cr2", "a.cr2+", "a.cr2"])
    })

    it("treats a neighbour whose decode throws as soft: it gets the full decode once it is in view", async () => {
      control()
      const view = await openWith(project(names(2)))
      await turn()
      vi.useFakeTimers()
      await release()
      await act(async () => {
        calls[1].fail(new Error("boom"))
        await advanceTimers(10)
      })
      expect(view.result.current.rawFailedKeys.size).toBe(0)
      await act(async () => {
        view.result.current.goToIndex(1)
        await advanceTimers(260)
      })
      expect(started()).toEqual(["a.cr2", "b.cr2", "b.cr2+"])
      await act(async () => {
        calls[2].fail(new Error("boom"))
        await advanceTimers(10)
      })
      expect([...view.result.current.rawFailedKeys]).toEqual(["b.cr2"])
    })
  })

  describe("requestFullRaw", () => {
    it("decodes a RAW in full once, and only when it has a preview", async () => {
      control()
      const view = await openWith(project(["a.cr2", "b.jpg", ...names(3).slice(2)]))
      await turn()
      act(() => view.result.current.requestFullRaw("a.cr2")) // no preview yet
      act(() => view.result.current.requestFullRaw("nope.cr2")) // unknown
      expect(started()).toEqual(["a.cr2"])
      await release()
      act(() => view.result.current.requestFullRaw("b.jpg")) // not a RAW
      act(() => view.result.current.requestFullRaw("a.cr2"))
      act(() => view.result.current.requestFullRaw("a.cr2"))
      await turn()
      expect(started().filter(n => n.endsWith("+"))).toEqual(["a.cr2+"])
    })

    it("keeps the preview when the full decode gives nothing or throws", async () => {
      control()
      const view = await openWith(project(names(2)))
      await turn()
      await release()
      act(() => view.result.current.requestFullRaw("a.cr2"))
      await turn()
      await release() // b, embedded: it was already in flight
      await release(true, null) // a, full
      expect(view.result.current.rawFailedKeys.size).toBe(0)
      expect(view.result.current.rawPreviewUrls.get("a.cr2")).toBe("blob:emb-a.cr2")
    })

    it("lets go of a full result that arrives after the photo left the window, and may ask again", async () => {
      control()
      const revoke = vi.spyOn(URL, "revokeObjectURL")
      const view = await openWith(project(many))
      await turn()
      await release() // p0
      act(() => view.result.current.requestFullRaw("p0.cr2"))
      await go(view, 39)
      const full = calls.findIndex(c => c.full)
      await act(async () => {
        calls[full].answer({ url: "blob:late-full", sharp: true })
        await new Promise(r => setImmediate(r))
      })
      expect(revoke).toHaveBeenCalledWith("blob:late-full")
      // The embedded preview left with the window; back in it, the photo decodes again before a full decode can follow.
      expect(view.result.current.rawPreviewUrls.has("p0.cr2")).toBe(false)
      await go(view, 0)
      for (let i = 0; i < 12 && !view.result.current.rawPreviewUrls.has("p0.cr2"); i++) {
        if (answered < calls.length) await release()
        else await turn()
      }
      act(() => view.result.current.requestFullRaw("p0.cr2"))
      expect(calls.filter(c => c.full)).toHaveLength(2)
    })
  })
})
