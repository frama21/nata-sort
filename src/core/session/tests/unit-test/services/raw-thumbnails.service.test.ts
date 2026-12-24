import "@/test/node-env"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"

import { configureCore } from "@/core/ports"
import type { Session } from "@/core/session"
import { asHandle } from "@/test/catalog-fake-fs"
import { endSession, freshSession, project } from "../../mocks/session-fixture"

/** Decodes wait until the test lets them go, so it decides what is in flight. */
let waiting: { name: string; done: (url: string | null) => void; fail: () => void }[]
let decoded: string[]
let revoked: string[]
let session: Session

const settle = () => new Promise<void>(resolve => setTimeout(resolve, 5))
const running = () => waiting.map(w => w.name)
const finish = async (name: string, url: string | null = `blob:${name}`) => {
  const [call] = waiting.splice(running().indexOf(name), 1)
  call.done(url)
  await settle()
}
const drain = async () => {
  while (waiting.length > 0) await finish(waiting[0].name)
}
const names = Array.from({ length: 9 }, (_, i) => `p${i}.cr2`)
const thumbs = () => [...session.getState().rawThumbUrls.keys()].sort()
const open = async (files = names) => {
  await session.actions.openFolder(asHandle(project(files)))
  await settle()
}

beforeEach(() => {
  ;({ session } = freshSession())
  waiting = []
  decoded = []
  revoked = []
  session.subscribeEvents(e => void (e.type === "urlRevoked" && revoked.push(e.url)))
  configureCore({
    decoder: {
      rawDimensions: async () => null,
      decodeRaw: async () => null,
      rawThumbnail: file => {
        decoded.push(file.name)
        return new Promise((done, reject) =>
          waiting.push({ name: file.name, done, fail: () => reject(new Error("x")) })
        )
      }
    }
  })
})
afterEach(() => endSession(session))

describe("raw thumbnails service", () => {
  it("keeps the decodes running while a Cut replaces the photo list, and decodes nothing twice", async () => {
    await open()
    await session.actions.addFolder("Keep")
    await session.actions.setMoveMode("cut")
    await session.actions.sortPhotosTo(["p8.cr2"], session.getState().folders[0].id, "cut")
    await settle()
    await drain()
    expect(thumbs()).toEqual(names)
    expect(decoded.toSorted()).toEqual(names)
    expect(revoked).toEqual([])
  })

  it("takes the photos in view first, then the nearest to the current one, reading both at every pick", async () => {
    await open()
    expect(running()).toEqual(["p0.cr2", "p1.cr2", "p2.cr2"])
    session.actions.setPhotosInView(["p6.cr2", "p7.cr2"])
    await finish("p0.cr2")
    await finish("p1.cr2")
    expect(running()).toEqual(["p2.cr2", "p6.cr2", "p7.cr2"])
    session.actions.goToIndex(4)
    await finish("p2.cr2")
    expect(running().at(-1)).toBe("p4.cr2")
    await drain()
    expect(decoded).toHaveLength(names.length)
  })

  it("never runs more than three decodes, and does not retry one that failed or had no preview", async () => {
    await open()
    waiting.shift()!.fail()
    await settle()
    await finish("p1.cr2", null)
    expect(waiting).toHaveLength(3)
    session.actions.setMoveMode("cut")
    await drain()
    expect(decoded.toSorted()).toEqual(names)
    expect(thumbs()).toEqual(names.slice(2))
  })

  it("revokes a late result after the same folder is opened again and decodes it anew", async () => {
    const dir = asHandle(project(["a.cr2"]))
    await session.actions.openFolder(dir)
    await settle()
    await session.actions.openFolder(dir)
    await settle()
    await finish("a.cr2", "blob:old")
    expect(revoked).toContain("blob:old")
    expect(thumbs()).toEqual([])
    await finish("a.cr2", "blob:new")
    expect(session.getState().rawThumbUrls.get("a.cr2")).toBe("blob:new")
  })

  it("decodes nothing more after the project is closed", async () => {
    await open()
    session.actions.closeProject()
    await settle()
    await drain()
    expect(decoded).toHaveLength(3)
    expect(revoked.toSorted()).toEqual(["blob:p0.cr2", "blob:p1.cr2", "blob:p2.cr2"])
    expect(thumbs()).toEqual([])
  })
})
