import "@/test/node-env"
import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test"

import { configureCore, CoreError, resetCore, type Notice } from "@/core/ports"
import { FOLDER_COLORS } from "@/core/project"
import { createSession, NO_FILTER, type Session, type SessionEvent } from "@/core/session"
import { asHandle, makeDir, type FakeDir } from "@/test/catalog-fake-fs"
import { mockModule } from "@/test/mock-module"
import type { PhotoMetadata } from "@/core/media"

// Every metadata read is recorded; a test can take it over with `reader.run` to hold, fail or answer a read itself.
const reader = {
  calls: [] as string[],
  run: null as null | ((file: File) => Promise<PhotoMetadata>)
}
await mockModule<typeof import("@/core/media/metadata")>("@/core/media/metadata", real => ({
  extractMetadata: (file: File, deep?: boolean) => {
    reader.calls.push(file.name)
    return reader.run ? reader.run(file) : real.extractMetadata(file, deep)
  }
}))

let notices: Notice[]
let session: Session
beforeEach(() => {
  reader.calls = []
  reader.run = null
  vi.spyOn(console, "warn").mockImplementation(() => {})
  notices = []
  resetCore()
  configureCore({ notify: n => void notices.push(n) })
  session = createSession()
})
afterEach(() => {
  session.dispose()
  resetCore()
})

const project = (names: string[]): FakeDir => {
  const dir = makeDir("Trip")
  for (const n of names) dir.files.set(n, new File([`content of ${n}`], n))
  return dir
}
const tick = () => new Promise<void>(resolve => queueMicrotask(resolve))
const kinds = () => notices.map(n => (n.kind === "clear" ? "clear" : `${n.kind}:${n.code}`))

describe("headless session", () => {
  it("opens a folder without a browser: state, notices with codes, and the notice that ends the busy state", async () => {
    const dir = project(["b.jpg", "a.jpg", "notes.txt"])
    await session.actions.openFolder(asHandle(dir))
    const s = session.getState()
    expect(s.photos.map(p => p.name).sort()).toEqual(["a.jpg", "b.jpg"])
    expect(s.projectName).toBe("Trip")
    expect(s.isLoading).toBe(false)
    expect(s.error).toBeNull()
    expect(session.actions.getRootHandle()).toBe(dir as never)
    expect(kinds()).toEqual([
      "loading:toast.loadingProject",
      "success:toast.dbCreated",
      "loading:toast.readingDates",
      "success:toast.projectLoaded",
      "clear"
    ])
    expect(notices[2]).toMatchObject({ params: { processed: 2, total: 2 } })
  })

  it("tells the listeners once per tick however many changes there were, or at once on `flush`", async () => {
    await session.actions.openFolder(asHandle(project(["a.jpg", "b.jpg"])))
    await tick()
    let calls = 0
    const stop = session.subscribe(() => calls++)
    session.actions.toggleSelect(0)
    session.actions.toggleSelect(1)
    session.actions.goToIndex(1)
    expect(session.getState().selectedKeys.size).toBe(2)
    expect(session.getState().currentIndex).toBe(1)
    expect(calls).toBe(0)
    await tick()
    expect(calls).toBe(1)
    session.actions.clearSelection()
    session.flush()
    expect(calls).toBe(2)
    stop()
    session.actions.goToIndex(0)
    await tick()
    expect(calls).toBe(2)
  })

  it("reports what a browser does for it as events, until the listener is removed", async () => {
    await session.actions.openFolder(asHandle(project(["a.jpg"])))
    const events: SessionEvent[] = []
    const stop = session.subscribeEvents(e => void events.push(e))
    session.actions.recreatePreviewUrl("a.jpg")
    const before = session.getState().photos[0]
    session.actions.closeProject()
    expect(events.map(e => e.type)).toEqual(["photoUrlDropped", "photoUrlsCleared"])
    expect(events[0]).toMatchObject({ photo: { key: "a.jpg" } })
    expect(before.key).toBe("a.jpg")
    stop()
    session.actions.closeProject()
    expect(events).toHaveLength(2)
    expect(session.getState().photos).toEqual([])
  })

  it("says why a name or a shortcut was refused with a code the UI translates, in the error and in a notice", async () => {
    await session.actions.addFolder("Keep")
    expect(session.getState().error).toEqual({ code: "toast.pickFolderFirst" })
    session.actions.clearError()
    expect(session.getState().error).toBeNull()

    const dir = project(["a.jpg"])
    await session.actions.openFolder(asHandle(dir))
    notices.length = 0
    expect(await session.actions.addFolder("bad/name")).toBe(false)
    const { error } = session.getState()
    expect(error?.code).toBe("folderName.illegalChars")
    expect(notices[0]).toMatchObject({ kind: "error", code: error?.code, icon: "folder" })

    expect(await session.actions.addFolder("Keep")).toBe(true)
    const id = session.getState().folders[0].id
    await session.actions.setFolderShortcut(id, "u")
    expect(session.getState().error).toMatchObject({ code: "shortcut.reservedUsed" })
    // The action is still the i18n key of its label: translating it is the UI's job.
    expect(typeof session.getState().error?.params?.action).toBe("string")
    expect(session.getState().folders[0].shortcut).toBe("1")
  })

  it("turns a failure to open into an error: a code for the engine's, the text for any other, nothing for a cancel", async () => {
    await session.actions.openFolder(Promise.reject(new CoreError("toast.recentMissing", { n: 1 })))
    expect(session.getState().error).toEqual({ code: "toast.recentMissing", params: { n: 1 } })
    expect(session.getState().isLoading).toBe(false)

    await session.actions.openFolder(Promise.reject(new Error("disk on fire")))
    expect(session.getState().error).toEqual({ code: "", text: "disk on fire" })
    expect(kinds().filter(k => k === "error:toast.projectLoadFailed")).toHaveLength(2)

    notices.length = 0
    session.actions.clearError()
    await session.actions.openFolder(Promise.reject(new DOMException("cancelled", "AbortError")))
    await session.actions.openFolder(Promise.reject("not an error"))
    expect(session.getState().error).toBeNull()
    expect(kinds()).toEqual(["loading:toast.loadingProject", "clear", "loading:toast.loadingProject", "clear"])
  })

  it("says nothing was found in a folder without photos, with the folder's name", async () => {
    await session.actions.openFolder(asHandle(project(["notes.txt"])))
    expect(session.getState().error).toEqual({ code: "toast.noSupportedPhotos", params: { name: "Trip" } })
  })

  it("reads unsaved writes and the focus of the window without a document", async () => {
    await session.actions.openFolder(asHandle(project(["a.jpg"])))
    await session.actions.windowFocused()
    expect(session.getState().externalChange).toBe(false)
  })

  it("colours new folders by cycling the seven presets, and saves a custom colour once, as a canonical hex", async () => {
    const dir = project(["a.jpg"])
    await session.actions.openFolder(asHandle(dir))
    for (let i = 1; i <= 8; i++) await session.actions.addFolder(`F${i}`)
    const folders = session.getState().folders
    expect(folders.map(f => f.color)).toEqual([...FOLDER_COLORS, "bg-folder-1"])

    await session.actions.setFolderColor(folders[0].id, "#14B8A6")
    expect(session.getState().folders[0].color).toBe("#14b8a6")
    const saved = JSON.parse(await dir.files.get(".nata-sort-db.json")!.text()) as { folders: { color: string }[] }
    expect(saved.folders[0].color).toBe("#14b8a6")
    await session.actions.setFolderColor(folders[0].id, "not-a-colour")
    expect(session.getState().folders[0].color).toBe("bg-folder-8")
  })

  it("marks a photo with a hex label, and the same hex again clears it", async () => {
    await session.actions.openFolder(asHandle(project(["a.jpg"])))
    const label = () => session.getState().marksByPath.get("a.jpg")?.colorLabel ?? null
    session.actions.applyCatalogAction({ kind: "label", value: "#14b8a6" })
    expect(label()).toBe("#14b8a6")
    session.actions.applyCatalogAction({ kind: "label", value: "#14b8a6" })
    expect(label()).toBeNull()
    session.actions.applyCatalogAction({ kind: "label", value: "#14b8a6" })
    session.actions.applyCatalogAction({ kind: "label", value: "red" })
    expect(label()).toBe("red")
    expect(await session.actions.setMarksOf(["a.jpg"], {})).toBe("written")
  })

  it("renames the open project in the recent list and the top bar, and says no when there is nothing to rename", async () => {
    const records = new Map<string, { id: string }>()
    configureCore({
      recents: {
        list: async () => [...records.values()],
        get: async id => records.get(id),
        put: async r => void records.set(r.id, r),
        delete: async id => void records.delete(id)
      }
    })
    expect(await session.actions.renameProject("Nothing open")).toBe(false)
    await session.actions.openFolder(asHandle(project(["a.jpg"])))
    await new Promise(resolve => setTimeout(resolve, 20)) // the recent entry is saved after the open
    expect(session.getState().projectId).not.toBeNull()
    expect(await session.actions.renameProject("  ")).toBe(false)
    expect(await session.actions.renameProject("Holiday 2026")).toBe(true)
    expect(session.getState().projectName).toBe("Holiday 2026")
    expect([...records.values()][0]).toMatchObject({ name: "Holiday 2026", renamed: true })
  })

  it("drops a removed folder from the filter, so the view does not go empty", async () => {
    await session.actions.openFolder(asHandle(project(["a.jpg", "b.jpg"])))
    await session.actions.addFolder("Keep")
    await session.actions.addFolder("Other")
    const [keep, other] = session.getState().folders
    session.actions.setFilter({ ...NO_FILTER, folders: [keep.id, other.id] })
    expect(await session.actions.removeFolder(keep.id)).toBe(true)
    expect(session.getState().filter.folders).toEqual([other.id])
    expect(await session.actions.removeFolder(other.id)).toBe(true)
    expect(session.getState().filter).toEqual(NO_FILTER)
  })

  it("tracks the way the user steps and counts every move, so work for an older photo can be told apart", async () => {
    await session.actions.openFolder(asHandle(project(["a.jpg", "b.jpg", "c.jpg", "d.jpg", "e.jpg"])))
    await tick()
    session.actions.goToIndex(3)
    session.flush()
    const start = session.getState().navEpoch
    expect(session.getState().navDirection).toBe("forward")
    session.actions.navigatePhoto("prev")
    session.flush()
    session.actions.navigatePhoto("prev")
    session.flush()
    expect(session.getState().navDirection).toBe("backward")
    expect(session.getState().navEpoch).toBe(start + 2)
    session.actions.navigatePhoto("next")
    session.flush()
    expect(session.getState().navDirection).toBe("forward")
  })
  describe("lazy metadata", () => {
    const settle = async () => {
      for (let i = 0; i < 5; i++) {
        session.flush()
        await new Promise<void>(resolve => setImmediate(resolve))
      }
    }
    // Reads fail while the folder opens, so nothing is cached and the lazy reader has work to do afterwards.
    const openUncached = async () => {
      reader.run = () => Promise.reject(new Error("unreadable"))
      await session.actions.openFolder(asHandle(project(["a.jpg", "b.jpg", "c.jpg", "d.jpg", "e.jpg"])))
      await settle()
      reader.calls = []
    }

    it("reads the photo in view first, then the window in the direction of travel", async () => {
      await openUncached()
      session.actions.goToIndex(3)
      await settle()
      expect(reader.calls).toEqual(["d.jpg", "e.jpg", "c.jpg"]) // current, +1, -1
    })

    it("does not carry on with the old window once the user has moved on", async () => {
      await openUncached()
      const held: Array<() => void> = []
      reader.run = file =>
        new Promise<PhotoMetadata>((_, reject) => {
          held.push(() => reject(new Error(`cannot read ${file.name}`)))
        })
      session.actions.goToIndex(2) // reads c.jpg, which stays pending
      await settle()
      expect(reader.calls).toEqual(["c.jpg"])
      session.actions.goToIndex(4) // the old run is now stale
      await settle()
      expect(reader.calls).toEqual(["c.jpg", "e.jpg"])
      held[0]() // the old read fails: the old run must not go on to d.jpg or b.jpg
      await settle()
      expect(reader.calls).toEqual(["c.jpg", "e.jpg"])
    })
  })
})
