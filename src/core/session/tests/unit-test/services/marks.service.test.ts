import "@/test/node-env"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"

import type { Session } from "@/core/session"
import { asHandle } from "@/test/catalog-fake-fs"
import { endSession, freshSession, project } from "../../mocks/session-fixture"

let session: Session
beforeEach(() => {
  ;({ session } = freshSession())
})
afterEach(() => endSession(session))

describe("marks service", () => {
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
})
