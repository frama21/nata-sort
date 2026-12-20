import "@/test/node-env"
import { beforeEach, describe, expect, it, vi } from "bun:test"

import type { FileHandlePort } from "../../../../../ports"
import { clearSortFolder, moveFileHandle } from "../../../services/file-ops.service"
import { asHandle, bytes, makeDir } from "../../mocks/folder-fake"

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {})
})

const setup = () => {
  const root = makeDir("proj")
  const dir = makeDir("Keep")
  root.dirs.set("Keep", dir)
  return { root, dir }
}

describe("moveFileHandle", () => {
  it("uses the native move() when the browser has it and stops there", async () => {
    const { root, dir } = setup()
    const move = vi.fn(async () => {})
    const handle = { move, getFile: vi.fn() } as unknown as FileHandlePort
    await moveFileHandle(handle, asHandle(dir), "a.jpg", asHandle(root), "a.jpg")
    expect(move).toHaveBeenCalledWith(asHandle(dir), "a.jpg")
    expect(handle.getFile).not.toHaveBeenCalled()
  })
})

describe("clearSortFolder when a file cannot be handled", () => {
  it("keeps that file and the directory, and clears the others", async () => {
    const { root, dir } = setup()
    dir.files.set("a.jpg", bytes(10, 1, "a.jpg"))
    dir.files.set("b.jpg", bytes(10, 2, "b.jpg"))
    const removeEntry = dir.removeEntry
    dir.removeEntry = async name => {
      if (name === "a.jpg") throw new DOMException("locked", "NoModificationAllowedError")
      return removeEntry(name)
    }
    const res = await clearSortFolder(asHandle(root), asHandle(dir), "copy")
    expect(res).toMatchObject({ deleted: ["b.jpg"], kept: 1, removed: false })
    expect([...dir.files.keys()]).toEqual(["a.jpg"])
    expect(root.dirs.has("Keep")).toBe(true)
  })

  it("counts the directory as removed when it is already gone", async () => {
    const { root, dir } = setup()
    root.dirs.delete("Keep") // removed by someone else meanwhile
    const res = await clearSortFolder(asHandle(root), asHandle(dir), "copy")
    expect(res).toMatchObject({ kept: 0, removed: true })
  })

  it("keeps the directory when removing it fails for another reason", async () => {
    const { root, dir } = setup()
    root.removeEntry = async () => {
      throw new Error("disk error")
    }
    const res = await clearSortFolder(asHandle(root), asHandle(dir), "copy")
    expect(res).toMatchObject({ kept: 1, removed: false })
  })
})
