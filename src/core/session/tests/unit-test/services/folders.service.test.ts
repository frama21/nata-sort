import "@/test/node-env"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"

import type { Notice } from "@/core/ports"
import { FOLDER_COLORS } from "@/core/project"
import { NO_FILTER, type Session } from "@/core/session"
import { asHandle } from "@/test/catalog-fake-fs"
import { endSession, freshSession, project } from "../../mocks/session-fixture"

let notices: Notice[]
let session: Session
beforeEach(() => {
  ;({ session, notices } = freshSession())
})
afterEach(() => endSession(session))

describe("folders service", () => {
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
})
