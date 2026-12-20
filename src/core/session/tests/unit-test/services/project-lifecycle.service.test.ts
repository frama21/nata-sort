import "@/test/node-env"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"

import { configureCore } from "@/core/ports"
import type { Session } from "@/core/session"
import { asHandle } from "@/test/catalog-fake-fs"
import { endSession, freshSession, project } from "../../mocks/session-fixture"

let session: Session
beforeEach(() => {
  ;({ session } = freshSession())
})
afterEach(() => endSession(session))

describe("project lifecycle service", () => {
  it("reads unsaved writes and the focus of the window without a document", async () => {
    await session.actions.openFolder(asHandle(project(["a.jpg"])))
    await session.actions.windowFocused()
    expect(session.getState().externalChange).toBe(false)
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
})
