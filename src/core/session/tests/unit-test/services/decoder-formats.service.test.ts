import "@/test/node-env"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"

import { configureCore } from "@/core/ports"
import type { Session } from "@/core/session"
import { asHandle } from "@/test/catalog-fake-fs"
import { endSession, freshSession, project } from "../../mocks/session-fixture"

let previews: string[]
let thumbs: string[]
let session: Session

const settle = () => new Promise<void>(resolve => setTimeout(resolve, 20))

beforeEach(() => {
  ;({ session } = freshSession())
  previews = []
  thumbs = []
  configureCore({
    decoder: {
      rawDimensions: async () => null,
      decodeRaw: async (file, opts) => {
        previews.push(opts?.full ? `full:${file.name}` : file.name)
        return { url: `blob:${file.name}`, sharp: true }
      },
      rawThumbnail: async file => {
        thumbs.push(file.name)
        return `blob:thumb:${file.name}`
      }
    }
  })
})
afterEach(() => endSession(session))

describe("formats the browser cannot show, and video", () => {
  it("previews HEIC, TIFF and JPEG 2000 like RAW, and makes thumbnails for video too", async () => {
    await session.actions.openFolder(asHandle(project(["a.heic", "b.tif", "c.jp2", "d.mp4", "e.jpg"])))
    await settle()
    expect([...previews].sort()).toEqual(["a.heic", "b.tif", "c.jp2"])
    expect([...thumbs].sort()).toEqual(["a.heic", "b.tif", "c.jp2", "d.mp4"])
    expect(session.getState().rawThumbUrls.get("d.mp4")).toBe("blob:thumb:d.mp4")

    session.actions.requestFullRaw("a.heic")
    await settle()
    expect(previews).toContain("full:a.heic")
  })

  it("remembers that this device cannot decode a preview, until a retry", async () => {
    let asked = 0
    configureCore({
      decoder: {
        rawDimensions: async () => null,
        decodeRaw: async () => (asked++, "unsupported" as const),
        rawThumbnail: async () => null
      }
    })
    await session.actions.openFolder(asHandle(project(["a.heic"])))
    await settle()
    expect([...session.getState().rawUnsupportedKeys]).toEqual(["a.heic"])
    expect([...session.getState().rawFailedKeys]).toEqual(["a.heic"])
    session.actions.retryRawDecode("a.heic")
    await settle()
    expect(asked).toBe(2)
  })

  it("says so too when only the full decode cannot be done", async () => {
    configureCore({
      decoder: {
        rawDimensions: async () => null,
        decodeRaw: async (_, opts) => (opts?.full ? ("unsupported" as const) : null),
        rawThumbnail: async () => null
      }
    })
    await session.actions.openFolder(asHandle(project(["a.heic"])))
    await settle()
    await new Promise<void>(resolve => setTimeout(resolve, 1500))
    expect([...session.getState().rawUnsupportedKeys]).toEqual(["a.heic"])
  }, 10_000)
})
