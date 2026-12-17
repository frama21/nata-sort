import "@/test/node-env"
import { beforeEach, describe, expect, it, vi } from "bun:test"

import { configureCore, resetCore } from "../../../../ports/config"
import type { FolderPort } from "../../../../ports/folder.types"
import type { Notice } from "../../../../ports/notice"
import { MemoryDirectoryHandle } from "@/test/global-mocks/file-system"
import { initProjectDatabase, updateDatabaseAfterOperation, updateDatabaseFolders } from "@/core/project"

const DB = ".nata-sort-db.json"

const validState = (overrides: Record<string, unknown> = {}) => ({
  version: "2.0",
  folders: [{ id: "f1", name: "Keep", shortcut: "1", color: "bg-red-500", createdAt: 1 }],
  sortedPhotos: { "a.jpg": "f1" },
  moveMode: "cut",
  currentIndex: 2,
  operations: [],
  metadataCache: {},
  stats: { totalPhotos: 3, sortedCount: 1, successOperations: 0, failedOperations: 0 },
  timestamp: 1,
  ...overrides
})

const readDb = async (dir: MemoryDirectoryHandle) => JSON.parse((await dir.files.get(DB)?.text()) ?? "null")
const notices: Notice[] = []
const codes = () => notices.map(n => (n.kind === "clear" ? "clear" : n.code))

/** The in-memory fake as the engine's folder type. */
const port = (dir: MemoryDirectoryHandle) => dir as unknown as FolderPort

describe("project database (service + folder handle)", () => {
  beforeEach(() => {
    notices.length = 0
    resetCore()
    configureCore({ notify: n => notices.push(n) })
    vi.spyOn(console, "warn").mockImplementation(() => {})
    vi.spyOn(console, "error").mockImplementation(() => {})
  })

  it("creates a fresh database on first open", async () => {
    const dir = new MemoryDirectoryHandle()
    const state = await initProjectDatabase(port(dir))

    expect(state).toMatchObject({ version: "2.0", folders: [], moveMode: "copy", currentIndex: 0 })
    expect(await readDb(dir)).toMatchObject({ version: "2.0", sortedPhotos: {} })
  })

  it("loads an existing valid database", async () => {
    const dir = new MemoryDirectoryHandle()
    dir.addFile(DB, JSON.stringify(validState()))

    const state = await initProjectDatabase(port(dir))

    expect(state.folders.map(f => f.name)).toEqual(["Keep"])
    expect(state.sortedPhotos["a.jpg"]).toBe("f1")
    expect(state.moveMode).toBe("cut")
  })

  it.each([
    ["corrupt JSON", "{not json", "toast.dbCorrupt"],
    ["an invalid shape", JSON.stringify({ hello: "world" }), "toast.dbInvalid"],
    ["an old version", JSON.stringify(validState({ version: "1.0" })), "toast.dbIncompatible"]
  ])("resets and warns the user on %s", async (_, content, code) => {
    const dir = new MemoryDirectoryHandle()
    dir.addFile(DB, content)

    const state = await initProjectDatabase(port(dir))

    expect(state.folders).toEqual([])
    expect(codes()).toContain(code)
    expect((await readDb(dir)).version).toBe("2.0")
  })

  it.each([
    ["corrupt JSON", "{not json"],
    ["an invalid shape", JSON.stringify({ hello: "world" })],
    ["an old version", JSON.stringify(validState({ version: "1.0" }))]
  ])("keeps the unusable file under another name instead of losing it (%s)", async (_, content) => {
    const dir = new MemoryDirectoryHandle()
    dir.addFile(DB, content)

    await initProjectDatabase(port(dir))

    const kept = [...dir.files.keys()].filter(name => name.startsWith(".nata-sort-db.unreadable-"))
    expect(kept).toHaveLength(1)
    expect(await dir.files.get(kept[0])?.text()).toBe(content) // byte for byte
    expect(notices).toContainEqual({
      kind: "success",
      code: "toast.dbKept",
      params: { name: kept[0] },
      icon: "db"
    })
  })

  describe("a database that must not be replaced", () => {
    const folder = { id: "f2", name: "New", shortcut: null, color: "bg-red-500", createdAt: 2, dirHandle: null }

    it("is left untouched, with progress kept in memory only, when the copy aside fails", async () => {
      const dir = new MemoryDirectoryHandle()
      dir.addFile(DB, "{not json")
      const open = dir.getFileHandle.bind(dir)
      dir.getFileHandle = (name, options) =>
        name.includes("unreadable") ? Promise.reject(new Error("disk full")) : open(name, options)

      const state = await initProjectDatabase(port(dir))
      await updateDatabaseFolders(port(dir), [folder])

      expect(state.folders).toEqual([]) // a fresh state in memory
      expect(await dir.files.get(DB)?.text()).toBe("{not json") // the original is still there
      expect(notices).toContainEqual({ kind: "success", code: "toast.dbNotBackedUp", icon: "folder" })
    })

    it("is left untouched, and not copied, when it comes from a newer major version", async () => {
      const dir = new MemoryDirectoryHandle()
      const newer = JSON.stringify(validState({ version: "3.0" }))
      dir.addFile(DB, newer)

      await initProjectDatabase(port(dir))
      await updateDatabaseFolders(port(dir), [folder])
      await updateDatabaseAfterOperation(port(dir), { currentIndex: 1, totalPhotos: 3 })

      expect(await dir.files.get(DB)?.text()).toBe(newer)
      expect([...dir.files.keys()]).toEqual([DB]) // no copy, no new file
      expect(notices).toContainEqual({ kind: "success", code: "toast.dbNewer", icon: "folder" })
    })

    it("does not block the next folder that opens normally", async () => {
      const blocked = new MemoryDirectoryHandle()
      blocked.addFile(DB, JSON.stringify(validState({ version: "3.0" })))
      await initProjectDatabase(port(blocked))

      const ok = new MemoryDirectoryHandle()
      await initProjectDatabase(port(ok))
      await updateDatabaseFolders(port(ok), [folder])

      expect((await readDb(ok)).folders.map((f: { name: string }) => f.name)).toEqual(["New"])
    })
  })

  it("makes no copy when the database is fine or missing", async () => {
    const fresh = new MemoryDirectoryHandle()
    await initProjectDatabase(port(fresh))
    const good = new MemoryDirectoryHandle()
    good.addFile(DB, JSON.stringify(validState()))
    await initProjectDatabase(port(good))

    for (const dir of [fresh, good])
      expect([...dir.files.keys()].some(name => name.includes("unreadable"))).toBe(false)
  })

  it.each(["nata-sort-db.json", "nata-photo-db.json", "photo-sorter-db.json"])(
    "migrates progress from the older %s",
    async legacy => {
      const dir = new MemoryDirectoryHandle()
      dir.addFile(legacy, JSON.stringify(validState()))

      const state = await initProjectDatabase(port(dir))

      expect(state.folders.map(f => f.name)).toEqual(["Keep"])
      await updateDatabaseFolders(port(dir), [])
      expect(await readDb(dir)).toMatchObject({ version: "2.0", folders: [] }) // re-saved under the current name
    }
  )

  it("strips prototype-pollution keys and coerces unsafe scalars on load", async () => {
    const dir = new MemoryDirectoryHandle()
    const crafted = `{"version":"2.0","folders":[{"id":"f1","name":"Keep"},{"bad":true}],
      "sortedPhotos":{"__proto__":{"polluted":"yes"},"constructor":"x","a.jpg":"f1","b.jpg":42},
      "moveMode":"delete-everything","currentIndex":-5,"operations":[]}`
    dir.addFile(DB, crafted)

    const state = await initProjectDatabase(port(dir))

    expect(Object.keys(state.sortedPhotos)).toEqual(["a.jpg"])
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect(state.folders).toHaveLength(1)
    expect(state.moveMode).toBe("copy")
    expect(state.currentIndex).toBe(0)
    expect(notices).toEqual([]) // the hook announces "loaded" once the scan is done, not the DB layer
  })

  it("drops folders whose name is a path, a control string or absurdly long", async () => {
    const dir = new MemoryDirectoryHandle()
    const names = ["Keep", "../x", "a/b", "..", "a\\u0000b", "z".repeat(300)]
    dir.addFile(
      DB,
      JSON.stringify({
        version: "2.0",
        folders: names.map((name, i) => ({ id: `f${i}`, name })),
        sortedPhotos: {},
        operations: []
      })
    )
    const state = await initProjectDatabase(port(dir))
    expect(state.folders.map(f => f.name)).toEqual(["Keep"])
  })

  it("serializes concurrent writes so no update is lost", async () => {
    const dir = new MemoryDirectoryHandle()
    await initProjectDatabase(port(dir))

    const keys = Array.from({ length: 20 }, (_, i) => `img_${i}.jpg`)
    await Promise.all([
      ...keys.map((k, i) =>
        updateDatabaseAfterOperation(port(dir), {
          sortedPatch: { [k]: "f1" },
          currentIndex: i,
          totalPhotos: keys.length,
          operations: [
            { photoName: k, folderId: "f1", folderName: "Keep", mode: "copy", success: true, timestamp: i }
          ]
        })
      ),
      updateDatabaseFolders(port(dir), [
        { id: "f1", name: "Keep", shortcut: "1", color: "bg-red-500", createdAt: 1, dirHandle: null }
      ])
    ])

    const db = await readDb(dir)
    expect(Object.keys(db.sortedPhotos).sort()).toEqual([...keys].sort())
    expect(db.operations).toHaveLength(20)
    expect(db.folders).toEqual([{ id: "f1", name: "Keep", shortcut: "1", color: "bg-red-500", createdAt: 1 }])
    expect(db.stats).toMatchObject({ sortedCount: 20, successOperations: 20 })
  })
})
