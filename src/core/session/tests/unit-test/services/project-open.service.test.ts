import "@/test/node-env"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"

import { CoreError, type Notice } from "@/core/ports"
import type { Session } from "@/core/session"
import { asHandle } from "@/test/catalog-fake-fs"
import { endSession, freshSession, kinds, project } from "../../mocks/session-fixture"

let notices: Notice[]
let session: Session
beforeEach(() => {
  ;({ session, notices } = freshSession())
})
afterEach(() => endSession(session))

describe("project open service", () => {
  it("opens a folder without a browser: state, notices with codes, and the notice that ends the busy state", async () => {
    const dir = project(["b.jpg", "a.jpg", "notes.txt"])
    await session.actions.openFolder(asHandle(dir))
    const s = session.getState()
    expect(s.photos.map(p => p.name).sort()).toEqual(["a.jpg", "b.jpg"])
    expect(s.projectName).toBe("Trip")
    expect(s.isLoading).toBe(false)
    expect(s.error).toBeNull()
    expect(session.actions.getRootHandle()).toBe(dir as never)
    expect(kinds(notices)).toEqual([
      "loading:toast.loadingProject",
      "success:toast.dbCreated",
      "loading:toast.readingDates",
      "success:toast.projectLoaded",
      "clear"
    ])
    expect(notices[2]).toMatchObject({ params: { processed: 2, total: 2 } })
  })

  it("turns a failure to open into an error: a code for the engine's, the text for any other, nothing for a cancel", async () => {
    await session.actions.openFolder(Promise.reject(new CoreError("toast.recentMissing", { n: 1 })))
    expect(session.getState().error).toEqual({ code: "toast.recentMissing", params: { n: 1 } })
    expect(session.getState().isLoading).toBe(false)

    await session.actions.openFolder(Promise.reject(new Error("disk on fire")))
    expect(session.getState().error).toEqual({ code: "", text: "disk on fire" })
    expect(kinds(notices).filter(k => k === "error:toast.projectLoadFailed")).toHaveLength(2)

    notices.length = 0
    session.actions.clearError()
    await session.actions.openFolder(Promise.reject(new DOMException("cancelled", "AbortError")))
    await session.actions.openFolder(Promise.reject("not an error"))
    expect(session.getState().error).toBeNull()
    expect(kinds(notices)).toEqual([
      "loading:toast.loadingProject",
      "clear",
      "loading:toast.loadingProject",
      "clear"
    ])
  })

  it("says once how many files were left out, with at most the three most common extensions", async () => {
    const ignored = [".hidden.psd", ".nata-sort-db.json", "a.xmp", "a.aae", "Thumbs.db", "notes.txt", "README"]
    const out = ["1.psd", "2.PSD", "3.exr", "4.exr", "5.zip", "6.ai", "7.psd"]
    const dir = project(["a.jpg", ...ignored, ...out])
    await session.actions.openFolder(asHandle(dir))
    const told = notices.filter(n => n.kind !== "clear" && n.code === "toast.filesNotShown")
    expect(told).toEqual([
      {
        kind: "info",
        code: "toast.filesNotShown",
        icon: "folder", // a toast: the activity indicator would keep an info message for good
        params: { count: 7, extensions: ".psd, .exr, .ai" }
      }
    ])
  })

  it("does not repeat the left out files when the project is read again in place", async () => {
    await session.actions.openFolder(asHandle(project(["a.jpg", "1.psd"])))
    notices.length = 0
    await session.actions.reloadExternal()
    expect(kinds(notices)).toContain("info:toast.projectChangedOutside")
    expect(kinds(notices)).not.toContain("info:toast.filesNotShown")
  })

  it("adds nothing about left out files when there is nothing to sort", async () => {
    await session.actions.openFolder(asHandle(project(["1.psd"])))
    expect(session.getState().error?.code).toBe("toast.noSupportedPhotos")
    expect(kinds(notices)).not.toContain("info:toast.filesNotShown")
  })

  it("says nothing was found in a folder without photos, with the folder's name", async () => {
    await session.actions.openFolder(asHandle(project(["notes.txt"])))
    expect(session.getState().error).toEqual({ code: "toast.noSupportedPhotos", params: { name: "Trip" } })
  })
})
