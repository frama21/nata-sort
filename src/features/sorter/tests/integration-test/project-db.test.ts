import { beforeEach, describe, expect, it, vi } from "bun:test"

import { useStatusStore } from "@/shared/stores/status.store"
import { MemoryDirectoryHandle } from "@/test/global-mocks/file-system"
import {
  initProjectDatabase,
  updateDatabaseAfterOperation,
  updateDatabaseFolders
} from "../../services/project-db.service"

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
const lastStatus = () => useStatusStore.getState().statuses.at(-1)?.message

describe("project database (service + folder handle)", () => {
  beforeEach(() => {
    useStatusStore.setState({ statuses: [] })
    vi.spyOn(console, "warn").mockImplementation(() => {})
    vi.spyOn(console, "error").mockImplementation(() => {})
  })

  it("creates a fresh database on first open", async () => {
    const dir = new MemoryDirectoryHandle()
    const state = await initProjectDatabase(dir.asHandle())

    expect(state).toMatchObject({ version: "2.0", folders: [], moveMode: "copy", currentIndex: 0 })
    expect(await readDb(dir)).toMatchObject({ version: "2.0", sortedPhotos: {} })
  })

  it("loads an existing valid database", async () => {
    const dir = new MemoryDirectoryHandle()
    dir.addFile(DB, JSON.stringify(validState()))

    const state = await initProjectDatabase(dir.asHandle())

    expect(state.folders.map(f => f.name)).toEqual(["Keep"])
    expect(state.sortedPhotos["a.jpg"]).toBe("f1")
    expect(state.moveMode).toBe("cut")
  })

  it.each([
    ["corrupt JSON", "{not json", "Database corrupt, rebuilt"],
    ["an invalid shape", JSON.stringify({ hello: "world" }), "Invalid database format, rebuilt"],
    [
      "an old version",
      JSON.stringify(validState({ version: "1.0" })),
      "Database version 1.0 incompatible, rebuilt"
    ]
  ])("resets and warns the user on %s", async (_, content, message) => {
    const dir = new MemoryDirectoryHandle()
    dir.addFile(DB, content)

    const state = await initProjectDatabase(dir.asHandle())

    expect(state.folders).toEqual([])
    expect(useStatusStore.getState().statuses.map(s => s.message)).toContain(message)
    expect((await readDb(dir)).version).toBe("2.0")
  })

  it.each([
    ["corrupt JSON", "{not json"],
    ["an invalid shape", JSON.stringify({ hello: "world" })],
    ["an old version", JSON.stringify(validState({ version: "1.0" }))]
  ])("keeps the unusable file under another name instead of losing it (%s)", async (_, content) => {
    const dir = new MemoryDirectoryHandle()
    dir.addFile(DB, content)

    await initProjectDatabase(dir.asHandle())

    const kept = [...dir.files.keys()].filter(name => name.startsWith(".nata-sort-db.unreadable-"))
    expect(kept).toHaveLength(1)
    expect(await dir.files.get(kept[0])?.text()).toBe(content) // byte for byte
    expect(useStatusStore.getState().statuses.map(s => s.message)).toContain(
      `The unreadable file was kept as ${kept[0]}`
    )
  })

  describe("a database that must not be replaced", () => {
    const folder = { id: "f2", name: "New", shortcut: null, color: "bg-red-500", createdAt: 2, dirHandle: null }

    it("is left untouched, with progress kept in memory only, when the copy aside fails", async () => {
      const dir = new MemoryDirectoryHandle()
      dir.addFile(DB, "{not json")
      const open = dir.getFileHandle.bind(dir)
      dir.getFileHandle = (name, options) =>
        name.includes("unreadable") ? Promise.reject(new Error("disk full")) : open(name, options)

      const state = await initProjectDatabase(dir.asHandle())
      await updateDatabaseFolders(dir.asHandle(), [folder])

      expect(state.folders).toEqual([]) // a fresh state in memory
      expect(await dir.files.get(DB)?.text()).toBe("{not json") // the original is still there
      expect(useStatusStore.getState().statuses.map(s => s.message)).toContain(
        "The unreadable project database could not be backed up, so NATA will not replace it or save progress here."
      )
    })

    it("is left untouched, and not copied, when it comes from a newer major version", async () => {
      const dir = new MemoryDirectoryHandle()
      const newer = JSON.stringify(validState({ version: "3.0" }))
      dir.addFile(DB, newer)

      await initProjectDatabase(dir.asHandle())
      await updateDatabaseFolders(dir.asHandle(), [folder])
      await updateDatabaseAfterOperation(dir.asHandle(), { currentIndex: 1, totalPhotos: 3 })

      expect(await dir.files.get(DB)?.text()).toBe(newer)
      expect([...dir.files.keys()]).toEqual([DB]) // no copy, no new file
      expect(
        useStatusStore
          .getState()
          .statuses.map(s => s.message)
          .join(" ")
      ).toContain("newer version of NATA")
    })

    it("does not block the next folder that opens normally", async () => {
      const blocked = new MemoryDirectoryHandle()
      blocked.addFile(DB, JSON.stringify(validState({ version: "3.0" })))
      await initProjectDatabase(blocked.asHandle())

      const ok = new MemoryDirectoryHandle()
      await initProjectDatabase(ok.asHandle())
      await updateDatabaseFolders(ok.asHandle(), [folder])

      expect((await readDb(ok)).folders.map((f: { name: string }) => f.name)).toEqual(["New"])
    })
  })

  it("makes no copy when the database is fine or missing", async () => {
    const fresh = new MemoryDirectoryHandle()
    await initProjectDatabase(fresh.asHandle())
    const good = new MemoryDirectoryHandle()
    good.addFile(DB, JSON.stringify(validState()))
    await initProjectDatabase(good.asHandle())

    for (const dir of [fresh, good])
      expect([...dir.files.keys()].some(name => name.includes("unreadable"))).toBe(false)
  })

  it.each(["nata-sort-db.json", "nata-photo-db.json", "photo-sorter-db.json"])(
    "migrates progress from the older %s",
    async legacy => {
      const dir = new MemoryDirectoryHandle()
      dir.addFile(legacy, JSON.stringify(validState()))

      const state = await initProjectDatabase(dir.asHandle())

      expect(state.folders.map(f => f.name)).toEqual(["Keep"])
      await updateDatabaseFolders(dir.asHandle(), [])
      expect(await readDb(dir)).toMatchObject({ version: "2.0", folders: [] }) // re-saved under the current name
    }
  )

  it("strips prototype-pollution keys and coerces unsafe scalars on load", async () => {
    const dir = new MemoryDirectoryHandle()
    const crafted = `{"version":"2.0","folders":[{"id":"f1","name":"Keep"},{"bad":true}],
      "sortedPhotos":{"__proto__":{"polluted":"yes"},"constructor":"x","a.jpg":"f1","b.jpg":42},
      "moveMode":"delete-everything","currentIndex":-5,"operations":[]}`
    dir.addFile(DB, crafted)

    const state = await initProjectDatabase(dir.asHandle())

    expect(Object.keys(state.sortedPhotos)).toEqual(["a.jpg"])
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect(state.folders).toHaveLength(1)
    expect(state.moveMode).toBe("copy")
    expect(state.currentIndex).toBe(0)
    expect(lastStatus()).toBeUndefined() // the hook announces "loaded" once the scan is done, not the DB layer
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
    const state = await initProjectDatabase(dir.asHandle())
    expect(state.folders.map(f => f.name)).toEqual(["Keep"])
  })

  it("serializes concurrent writes so no update is lost", async () => {
    const dir = new MemoryDirectoryHandle()
    await initProjectDatabase(dir.asHandle())

    const keys = Array.from({ length: 20 }, (_, i) => `img_${i}.jpg`)
    await Promise.all([
      ...keys.map((k, i) =>
        updateDatabaseAfterOperation(dir.asHandle(), {
          sortedPatch: { [k]: "f1" },
          currentIndex: i,
          totalPhotos: keys.length,
          operations: [
            { photoName: k, folderId: "f1", folderName: "Keep", mode: "copy", success: true, timestamp: i }
          ]
        })
      ),
      updateDatabaseFolders(dir.asHandle(), [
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
