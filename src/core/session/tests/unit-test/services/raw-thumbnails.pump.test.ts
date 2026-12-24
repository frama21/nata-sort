import "@/test/node-env"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"

import { configureCore, resetCore } from "@/core/ports"
import type { PhotoFile } from "@/core/project"
import { createRuntime, createStore, initialState } from "../../../helpers"
import { createRawThumbnailsService } from "../../../services/raw-thumbnails.service"

beforeEach(resetCore)
afterEach(resetCore)

describe("raw thumbnails of a photo that left the list", () => {
  it("revokes the late URL and keeps nothing", async () => {
    let done: (url: string) => void = () => {}
    configureCore({
      decoder: {
        rawDimensions: async () => null,
        decodeRaw: async () => null,
        rawThumbnail: () => new Promise<string>(r => (done = r))
      }
    })
    const store = createStore(initialState())
    const rt = createRuntime()
    const revoked: string[] = []
    createRawThumbnailsService({
      ...store,
      rt,
      emit: e => void (e.type === "urlRevoked" && revoked.push(e.url))
    })
    const photo = { key: "a.cr2", file: new File([""], "a.cr2"), format: { category: "raw" } } as PhotoFile
    store.set({ photos: [photo] })
    store.flush()
    store.set({ photos: [] })
    store.flush()
    done("blob:gone")
    await new Promise(r => setTimeout(r, 5))
    expect(revoked).toEqual(["blob:gone"])
    expect(store.get().rawThumbUrls.size).toBe(0)
    expect(rt.rawThumbKeys.size).toBe(0)
  })
})
