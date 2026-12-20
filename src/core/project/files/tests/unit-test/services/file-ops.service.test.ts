import "@/test/node-env"
import { describe, expect, it, vi } from "bun:test"

import { MemoryDirectoryHandle } from "@/test/global-mocks/file-system"
import type { FileHandlePort, FolderPort } from "../../../../../ports"
import type { PhotoFile } from "../../../../types"
import {
  applyAssign,
  clearSortFolder,
  getUniqueFileName,
  moveFileHandle
} from "../../../services/file-ops.service"
import { asHandle, bytes, makeDir } from "../../mocks/folder-fake"

/** The in-memory folder as the engine's folder port. */
const asDir = (dir: MemoryDirectoryHandle) => dir as unknown as FolderPort

const photoIn = (dir: MemoryDirectoryHandle, name: string, content = "data"): PhotoFile => {
  const handle = dir.addFile(name, content)
  return {
    id: 0,
    key: name,
    name,
    handle: handle as unknown as FileHandlePort,
    file: new File([content], name),
    size: content.length,
    format: { extensions: [".jpg"], label: "JPEG", category: "standard", previewable: true },
    metadata: { fileSize: content.length, megapixels: 0, isVideo: false, dimensions: { width: 0, height: 0 } }
  }
}

describe("getUniqueFileName", () => {
  it("keeps the name when it is free", async () => {
    const dir = new MemoryDirectoryHandle()
    expect(await getUniqueFileName(asDir(dir), "a.jpg")).toBe("a.jpg")
  })

  it("adds _1, _2 … before the extension on collision", async () => {
    const dir = new MemoryDirectoryHandle()
    dir.addFile("a.jpg", "x")
    expect(await getUniqueFileName(asDir(dir), "a.jpg")).toBe("a_1.jpg")
    dir.addFile("a_1.jpg", "x")
    expect(await getUniqueFileName(asDir(dir), "a.jpg")).toBe("a_2.jpg")
  })

  it("handles names without an extension and dotfiles", async () => {
    const dir = new MemoryDirectoryHandle()
    dir.addFile("README", "x")
    dir.addFile(".hidden", "x")
    expect(await getUniqueFileName(asDir(dir), "README")).toBe("README_1")
    expect(await getUniqueFileName(asDir(dir), ".hidden")).toBe(".hidden_1")
  })
})

describe("applyAssign", () => {
  it("copy keeps the original and never overwrites an existing target", async () => {
    const root = new MemoryDirectoryHandle()
    const target = await root.getDirectoryHandle("Keep", { create: true })
    target.addFile("a.jpg", "older")
    const photo = photoIn(root, "a.jpg", "new")

    const { createdName } = await applyAssign(photo, asDir(target), "copy", asDir(root))

    expect(createdName).toBe("a_1.jpg")
    expect(await target.files.get("a.jpg")?.text()).toBe("older")
    expect(await target.files.get("a_1.jpg")?.text()).toBe("new")
    expect(root.files.has("a.jpg")).toBe(true)
  })

  it("cut moves the file out of the source folder", async () => {
    const root = new MemoryDirectoryHandle()
    const target = await root.getDirectoryHandle("Keep", { create: true })
    const photo = photoIn(root, "a.jpg", "pixels")

    const { createdName } = await applyAssign(photo, asDir(target), "cut", asDir(root))

    expect(createdName).toBe("a.jpg")
    expect(root.files.has("a.jpg")).toBe(false)
    expect(await target.files.get("a.jpg")?.text()).toBe("pixels")
  })
})

describe("moveFileHandle", () => {
  it("falls back to copy-then-delete when move() exists but throws (Chrome on Android)", async () => {
    const root = new MemoryDirectoryHandle()
    const target = await root.getDirectoryHandle("Keep", { create: true })
    const photo = photoIn(root, "a.jpg", "pixels")
    vi.spyOn(console, "warn").mockImplementation(() => {})
    const move = vi.fn().mockRejectedValue(new DOMException("no", "InvalidStateError"))
    const handle = Object.assign(photo.handle, { move, getFile: async () => photo.file })

    await moveFileHandle(handle as unknown as FileHandlePort, asDir(target), "a.jpg", asDir(root), "a.jpg")

    expect(move).toHaveBeenCalledOnce()
    expect(root.files.has("a.jpg")).toBe(false)
    expect(await target.files.get("a.jpg")?.text()).toBe("pixels")
  })
})

describe("clearSortFolder", () => {
  const setup = () => {
    const root = makeDir("proj")
    const dir = makeDir("Keep")
    root.dirs.set("Keep", dir)
    return { root, dir }
  }

  it("copy: deletes the copies and the then-empty directory", async () => {
    const { root, dir } = setup()
    dir.files.set("a.jpg", bytes(10, 1, "a.jpg"))
    const res = await clearSortFolder(asHandle(root), asHandle(dir), "copy")
    expect(res).toMatchObject({ deleted: ["a.jpg"], kept: 0, removed: true })
    expect(root.dirs.has("Keep")).toBe(false)
  })

  it("cut: moves files back to the root without overwriting", async () => {
    const { root, dir } = setup()
    root.files.set("a.jpg", bytes(10, 2, "a.jpg"))
    dir.files.set("a.jpg", bytes(10, 1, "a.jpg"))
    const res = await clearSortFolder(asHandle(root), asHandle(dir), "cut")
    expect(res.moved.map(m => m.to)).toEqual(["a_1.jpg"])
    expect([...root.files.keys()].sort()).toEqual(["a.jpg", "a_1.jpg"])
    expect(root.dirs.has("Keep")).toBe(false)
  })

  it("copy: a file known to be cut in goes back to the root, not deleted", async () => {
    const { root, dir } = setup()
    dir.files.set("b.jpg", bytes(10, 1, "b.jpg"))
    await clearSortFolder(asHandle(root), asHandle(dir), "copy", new Set(["b.jpg"]))
    expect(root.files.has("b.jpg")).toBe(true)
  })

  it("keeps the directory and everything that is not NATA's when something else is in it", async () => {
    const { root, dir } = setup()
    dir.files.set("a.jpg", bytes(10, 1, "a.jpg"))
    dir.files.set("notes.txt", bytes(5, 2, "notes.txt"))
    const sub = makeDir("exports")
    sub.files.set("e.jpg", bytes(10, 3, "e.jpg"))
    dir.dirs.set("exports", sub)
    const res = await clearSortFolder(asHandle(root), asHandle(dir), "copy")
    expect(res).toMatchObject({ deleted: ["a.jpg"], kept: 2, removed: false })
    expect([...dir.files.keys()]).toEqual(["notes.txt"])
    expect([...sub.files.keys()]).toEqual(["e.jpg"])
  })
})
