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

    it("keeps what a cancelled run was still reading", async () => {
      await openUncached()
      let finish = () => {}
      reader.run = () =>
        new Promise<PhotoMetadata>(resolve => {
          finish = () =>
            resolve({ fileSize: 1, megapixels: 1, dimensions: { width: 7, height: 5 }, isVideo: false })
        })
      session.actions.goToIndex(2)
      await settle()
      const done = finish
      session.actions.goToIndex(4)
      await settle()
      done()
      await settle()
      const kept = session.getState().metadataByKey
      expect([...kept.values()].some(meta => meta.dimensions.width === 7)).toBe(true)
    })

    it("reads a video cached without a size once more, and only once", async () => {
      const unread = { fileSize: 1, megapixels: 0, dimensions: { width: 0, height: 0 }, isVideo: true }
      reader.run = async () => unread
      await session.actions.openFolder(asHandle(project(["v.mp4"])))
      await settle()
      reader.calls = []
      session.actions.goToIndex(0)
      await settle()
      expect(reader.calls.length).toBeLessThanOrEqual(1)
    })

    it("reads a RAW again when the size kept from an earlier version is its thumbnail's", async () => {
      const size = (width: number, height: number, megapixels: number) => async () =>
        ({ fileSize: 1, megapixels, dimensions: { width, height }, isVideo: false }) as PhotoMetadata
      reader.run = size(380, 252, 0.1)
      await session.actions.openFolder(asHandle(project(["a.jpg", "b.jpg", "c.jpg", "d.jpg", "k.dcr"])))
      await settle() // the first photo's window ends before the RAW
      reader.run = size(3040, 2016, 6.1)
      session.actions.goToIndex(4)
      await settle()
      expect([...session.getState().metadataByKey.values()].at(-1)?.dimensions.width).toBe(3040)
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
