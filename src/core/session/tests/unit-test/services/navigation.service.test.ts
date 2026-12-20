import "@/test/node-env"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"

import type { Session } from "@/core/session"
import { asHandle } from "@/test/catalog-fake-fs"
import { endSession, freshSession, project, tick } from "../../mocks/session-fixture"

let session: Session
beforeEach(() => {
  ;({ session } = freshSession())
})
afterEach(() => endSession(session))

describe("navigation service", () => {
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
})
