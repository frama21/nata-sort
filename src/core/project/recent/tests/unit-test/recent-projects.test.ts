import "@/test/node-env"
import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test"

import { configureCore, resetCore } from "../../../../ports/config"
import type { FolderPort } from "../../../../ports/folder.types"
import type { RecordStorePort } from "../../../../ports/store.types"
import {
  getRecentProject,
  listRecentProjects,
  removeRecentProject,
  renameRecentProject,
  saveRecentProject
} from "../../recent-projects"

/** Stands in for a real folder handle; two handles are "the same entry" when they share a path. */
class FakeDirectoryHandle {
  readonly kind = "directory"
  name: string
  path: string
  constructor(name: string, path = name) {
    this.name = name
    this.path = path
  }
  async isSameEntry(other: FakeDirectoryHandle) {
    return other.path === this.path
  }
}

const dir = (name: string, path?: string) => new FakeDirectoryHandle(name, path) as unknown as FolderPort

/** An in-memory record store; `failure` makes every call reject. */
class MemoryRecents implements RecordStorePort {
  records = new Map<string, { id: string }>()
  failure?: Error
  private check() {
    if (this.failure) throw this.failure
  }
  async list() {
    this.check()
    return [...this.records.values()]
  }
  async get(id: string) {
    this.check()
    return this.records.get(id)
  }
  async put(record: { id: string }) {
    this.check()
    this.records.set(record.id, record)
  }
  async delete(id: string) {
    this.check()
    this.records.delete(id)
  }
}

let store: MemoryRecents
beforeEach(() => {
  store = new MemoryRecents()
  configureCore({ recents: store })
})
afterEach(resetCore)

describe("recent projects", () => {
  it("starts empty and lists the newest project first", async () => {
    expect(await listRecentProjects()).toEqual([])
    const now = vi.spyOn(Date, "now").mockReturnValue(1000)
    const a = (await saveRecentProject(dir("Wedding"), 12))!
    now.mockReturnValue(2000)
    const b = (await saveRecentProject(dir("Trip"), 3))!
    now.mockRestore()
    expect((await listRecentProjects()).map(p => [p.id, p.name, p.photoCount])).toEqual([
      [b, "Trip", 3],
      [a, "Wedding", 12]
    ])
  })

  it("refreshes a folder that is already listed under the same id", async () => {
    const first = await saveRecentProject(dir("Wedding", "/p/wedding"), 12)
    const second = await saveRecentProject(dir("Wedding", "/p/wedding"), 20)
    expect(second).toBe(first)
    const all = await listRecentProjects()
    expect(all).toHaveLength(1)
    expect(all[0].photoCount).toBe(20)
  })

  it("keeps a name the user gave, and follows the folder otherwise", async () => {
    const id = (await saveRecentProject(dir("old", "/p/x"), 1))!
    await saveRecentProject(dir("renamed-on-disk", "/p/x"), 1)
    expect((await getRecentProject(id))?.name).toBe("renamed-on-disk")
    await renameRecentProject(id, "  Client shoot  ")
    await saveRecentProject(dir("again", "/p/x"), 2)
    expect(await getRecentProject(id)).toMatchObject({ name: "Client shoot", renamed: true, photoCount: 2 })
  })

  it("bounds a long folder name and gives a nameless folder a dash", async () => {
    await saveRecentProject(dir("n".repeat(400), "/long"), 1)
    await saveRecentProject(dir("", "/empty"), 1)
    const names = (await listRecentProjects()).map(p => p.name)
    expect(names).toContain("n".repeat(255))
    expect(names).toContain("—")
  })

  it("keeps only the 30 newest projects", async () => {
    const now = vi.spyOn(Date, "now")
    for (let i = 0; i < 32; i++) {
      now.mockReturnValue(i + 1)
      await saveRecentProject(dir(`p${i}`, `/p${i}`), i)
    }
    now.mockRestore()
    const all = await listRecentProjects()
    expect(all).toHaveLength(30)
    expect(all[0].name).toBe("p31")
    expect(all.at(-1)?.name).toBe("p2")
  })

  it("renames, rejects an empty name or a missing project, and bounds the name", async () => {
    const id = (await saveRecentProject(dir("a"), 1))!
    expect(await renameRecentProject(id, "   ")).toBeUndefined()
    expect(await renameRecentProject("missing", "x")).toBeUndefined()
    const renamed = await renameRecentProject(id, "z".repeat(300))
    expect(renamed?.name).toBe("z".repeat(255))
    expect((await getRecentProject(id))?.renamed).toBe(true)
  })

  it("removes a project and finds nothing for an unknown id", async () => {
    const id = (await saveRecentProject(dir("a"), 1))!
    await removeRecentProject(id)
    expect(await getRecentProject(id)).toBeUndefined()
    expect(await listRecentProjects()).toEqual([])
  })

  it("drops stored records that are not valid projects", async () => {
    const good = (await saveRecentProject(dir("good"), 1))!
    const handle = new FakeDirectoryHandle("h")
    const base = { id: "x", name: "n", photoCount: 1, updatedAt: 1, handle }
    const bad: unknown[] = [
      null,
      "text",
      { ...base, id: 5 },
      { ...base, name: "" },
      { ...base, name: "n".repeat(256) },
      { ...base, renamed: "yes" },
      { ...base, photoCount: 1.5 },
      { ...base, photoCount: -1 },
      { ...base, photoCount: "1" },
      { ...base, updatedAt: Number.NaN },
      { ...base, updatedAt: "now" },
      { ...base, handle: { name: "plain object" } },
      { ...base, handle: null }
    ]
    bad.forEach((record, i) => store.records.set(`bad-${i}`, record as { id: string }))
    expect((await listRecentProjects()).map(p => p.id)).toEqual([good])
  })

  it("accepts a valid record that carries the renamed flag", async () => {
    store.records.set("r", {
      id: "r",
      name: "R",
      renamed: true,
      photoCount: 0,
      updatedAt: 1,
      handle: new FakeDirectoryHandle("R")
    } as { id: string })
    expect((await listRecentProjects()).map(p => p.id)).toEqual(["r"])
  })

  it("treats a stored folder that cannot compare itself as a different folder", async () => {
    const id = (await saveRecentProject(dir("a", "/a"), 1))!
    const stored = store.records.get(id) as unknown as { handle: unknown }
    stored.handle = { kind: "directory", name: "a" }
    expect(await saveRecentProject(dir("a", "/a"), 1)).not.toBe(id)
  })

  describe("without a store", () => {
    beforeEach(() => configureCore({ recents: null }))

    it("has no recent projects, saves nothing and removes nothing", async () => {
      expect(await listRecentProjects()).toEqual([])
      expect(await saveRecentProject(dir("a"), 1)).toBeUndefined()
      expect(await renameRecentProject("x", "y")).toBeUndefined()
      await removeRecentProject("x")
    })
  })

  describe("when storage is unavailable", () => {
    beforeEach(() => {
      vi.spyOn(console, "warn").mockImplementation(() => {})
      store.failure = new Error("blocked")
    })

    it("lists nothing and saves nothing instead of throwing", async () => {
      expect(await listRecentProjects()).toEqual([])
      expect(await saveRecentProject(dir("a"), 1)).toBeUndefined()
      expect(console.warn).toHaveBeenCalledTimes(3) // the list, then the save's own list and the save
    })

    it("lets rename and remove fail loudly, the caller decides", async () => {
      store.failure = undefined
      const id = (await saveRecentProject(dir("a"), 1))!
      store.failure = new Error("transaction failed")
      await expect(removeRecentProject(id)).rejects.toThrow("transaction failed")
    })

    it("reports a failed save when only the write fails", async () => {
      store.failure = undefined
      store.put = async () => {
        throw new Error("quota")
      }
      expect(await saveRecentProject(dir("a"), 1)).toBeUndefined()
      expect(console.warn).toHaveBeenCalledTimes(1)
    })
  })
})
