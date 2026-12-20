import "@/test/node-env"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"

import type { Session, SessionEvent } from "@/core/session"
import { asHandle } from "@/test/catalog-fake-fs"
import { endSession, freshSession, project, tick } from "../../mocks/session-fixture"

let session: Session
beforeEach(() => {
  ;({ session } = freshSession())
})
afterEach(() => endSession(session))

describe("session service", () => {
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
})
