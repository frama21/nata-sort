import "@/test/node-env"
import { beforeEach, describe, expect, it, vi } from "bun:test"

import { configureCore, resetCore } from "../../../../ports/config"
import type { FolderPort } from "../../../../ports/folder.types"
import type { Notice } from "../../../../ports/notice"
import { MemoryDirectoryHandle } from "@/test/global-mocks/file-system"
import {
  dbChangedOutside,
  holdDbAutosave,
  initProjectDatabase,
  updateDatabaseCollections,
  updateDatabaseFolders,
  updateDatabaseMetadata,
  updateDatabaseMode
} from "@/core/project"

const DB = ".nata-sort-db.json"
const state = (extra: Record<string, unknown> = {}) =>
  JSON.stringify({ version: "2.0", folders: [], sortedPhotos: {}, operations: [], ...extra })
const readDb = async (dir: MemoryDirectoryHandle) => JSON.parse((await dir.files.get(DB)?.text()) ?? "null")
const notices: Notice[] = []

/** The in-memory fake as the engine's folder type. */
const port = (dir: MemoryDirectoryHandle) => dir as unknown as FolderPort

/** Makes every write (a `getFileHandle` that creates) of this folder fail from now on. */
const breakWrites = (dir: MemoryDirectoryHandle) => {
  const getFileHandle = dir.getFileHandle.bind(dir)
  dir.getFileHandle = async (name: string, options?: { create?: boolean }) => {
    if (options?.create) throw new DOMException("disk full", "QuotaExceededError")
    return getFileHandle(name, options)
  }
}

beforeEach(() => {
  notices.length = 0
  resetCore()
  configureCore({ notify: n => notices.push(n) })
  holdDbAutosave(false)
  vi.spyOn(console, "warn").mockImplementation(() => {})
  vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("saving the mode and the folder collections", () => {
  it("writes the mode", async () => {
    const dir = new MemoryDirectoryHandle()
    await initProjectDatabase(port(dir))
    await updateDatabaseMode(port(dir), "cut")
    expect((await readDb(dir)).moveMode).toBe("cut")
  })

  it("writes what NATA last wrote for the collections and reads it back", async () => {
    const dir = new MemoryDirectoryHandle()
    await initProjectDatabase(port(dir))
    await updateDatabaseCollections(port(dir), { f1: { name: "Keep", fileIds: ["a", "b"] } })
    const again = await initProjectDatabase(port(dir))
    expect(again.collectionSnapshots).toEqual({ f1: { name: "Keep", fileIds: ["a", "b"] } })
  })
})

describe("what is read back from the file", () => {
  it("keeps valid metadata and snapshots and drops malformed ones", async () => {
    const dir = new MemoryDirectoryHandle()
    const meta = { fileSize: 1, megapixels: 0, isVideo: false, dimensions: { width: 0, height: 0 } }
    dir.addFile(
      DB,
      state({
        metadataCache: { "a.jpg": meta, "b.jpg": "text", "c.jpg": null, "d.jpg": 5 },
        collectionSnapshots: {
          ok: { name: "Keep", fileIds: ["a"] },
          nameless: { fileIds: [] },
          notAList: { name: "x", fileIds: "a" },
          mixed: { name: "x", fileIds: ["a", 2] },
          nothing: null,
          text: "x",
          huge: { name: "x", fileIds: new Array(100_001).fill("a") }
        }
      })
    )
    const loaded = await initProjectDatabase(port(dir))
    expect(Object.keys(loaded.metadataCache ?? {})).toEqual(["a.jpg"])
    expect(Object.keys(loaded.collectionSnapshots ?? {})).toEqual(["ok"])
  })
})

describe("when the disk refuses a write", () => {
  it("tells the user for a write they asked for and clears the saving state", async () => {
    const dir = new MemoryDirectoryHandle()
    await initProjectDatabase(port(dir))
    breakWrites(dir)
    notices.length = 0
    await updateDatabaseFolders(port(dir), [])
    expect(notices).toEqual([{ kind: "error", code: "toast.dbFoldersFailed", icon: "db" }, { kind: "clear" }])
    expect(console.error).toHaveBeenCalledWith("[DB] update failed:", expect.any(DOMException))
  })

  it("stays silent for the background metadata write, only logging it", async () => {
    const dir = new MemoryDirectoryHandle()
    await initProjectDatabase(port(dir))
    breakWrites(dir)
    notices.length = 0
    await updateDatabaseMetadata(port(dir), {})
    expect(notices).toEqual([])
    expect(console.error).toHaveBeenCalledWith("[DB] update failed:", expect.any(DOMException))
  })

  it("rejects opening a folder where the first database cannot be created, and the queue goes on", async () => {
    const broken = new MemoryDirectoryHandle()
    breakWrites(broken)
    await expect(initProjectDatabase(port(broken))).rejects.toThrow("disk full")
    const fine = new MemoryDirectoryHandle()
    expect((await initProjectDatabase(port(fine))).version).toBe("2.0")
  })
})

describe("dbChangedOutside", () => {
  it("is false when the file can no longer be read", async () => {
    const dir = new MemoryDirectoryHandle()
    await initProjectDatabase(port(dir))
    dir.files.delete(DB)
    expect(await dbChangedOutside(port(dir))).toBe(false)
  })
})
