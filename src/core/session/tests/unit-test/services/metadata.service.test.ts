import "@/test/node-env"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"

import type { PhotoMetadata } from "@/core/media"
import type { Session } from "@/core/session"
import { asHandle } from "@/test/catalog-fake-fs"
import { endSession, freshSession, project, reader } from "../../mocks/session-fixture"

let session: Session
beforeEach(() => {
  ;({ session } = freshSession())
})
afterEach(() => endSession(session))

describe("metadata service", () => {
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
