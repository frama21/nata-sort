import { afterEach, describe, expect, it, vi } from "bun:test"
import { stubGlobal } from "@/test/globals"

import { dropPhotoUrl, photoUrl, retainPhotoUrls, revokeAllPhotoUrls } from "../../../utils/photo-url.utils"
import type { PhotoFile } from "@/core/project"

const photo = (name: string, previewable = true) =>
  ({ key: name, file: new File([], name), format: { previewable } }) as unknown as PhotoFile

let n = 0
const create = vi.fn(() => `blob:${n++}`)
const revoke = vi.fn()
stubGlobal("URL", Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }))

afterEach(() => {
  revokeAllPhotoUrls()
  create.mockClear()
  revoke.mockClear()
})

describe("photoUrl (lazy, bounded)", () => {
  it("makes a URL on first use, reuses it, and none for a format without preview", () => {
    const p = photo("a.jpg")
    expect(photoUrl(p)).toBe(photoUrl(p))
    expect(create).toHaveBeenCalledTimes(1)
    expect(photoUrl(photo("b.cr3", false))).toBeNull()
  })

  it("revokes the least recently used URLs past the bound", () => {
    const first = photo("first.jpg")
    photoUrl(first)
    for (let i = 0; i < 400; i++) photoUrl(photo(`p${i}.jpg`))
    expect(revoke).toHaveBeenCalledTimes(1)
    photoUrl(first) // gone: made again
    expect(create).toHaveBeenCalledTimes(402)
  })

  it("drop makes the next call a fresh URL; revoke-all clears them", () => {
    const p = photo("a.jpg")
    const u = photoUrl(p)
    dropPhotoUrl(p)
    expect(photoUrl(p)).not.toBe(u)
    revokeAllPhotoUrls()
    expect(revoke).toHaveBeenCalledTimes(2)
  })
})

describe("retainPhotoUrls", () => {
  it("revokes and forgets the URLs of files outside the set, and leaves the others as they were", () => {
    const keep = photo("keep.jpg")
    const gone = photo("gone.jpg")
    const kept = photoUrl(keep)
    const old = photoUrl(gone)
    retainPhotoUrls(new Set([keep.file]))
    expect(revoke).toHaveBeenCalledTimes(1)
    expect(revoke).toHaveBeenCalledWith(old)
    expect(photoUrl(keep)).toBe(kept)
    expect(photoUrl(gone)).not.toBe(old)
  })
})
