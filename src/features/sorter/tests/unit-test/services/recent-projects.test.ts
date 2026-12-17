import { beforeEach, describe, expect, it, vi } from "bun:test"
import { installFakeIndexedDb, type FakeIndexedDb } from "@/test/idb-fake"
import { stubGlobal } from "@/test/globals"
import {
  getRecentProject,
  listRecentProjects,
  removeRecentProject,
  renameRecentProject,
  saveRecentProject
} from "../../../services/recent-projects.service"

/** Stands in for a real folder handle; two handles are "the same entry" when they share a path. */
class FakeDirectoryHandle {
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

const dir = (name: string, path?: string) =>
  new FakeDirectoryHandle(name, path) as unknown as FileSystemDirectoryHandle

let idb: FakeIndexedDb
beforeEach(() => {
  stubGlobal("FileSystemDirectoryHandle", FakeDirectoryHandle)
  idb = installFakeIndexedDb()
})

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
    expect(idb.opened).toBe(idb.closed)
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
    const store = idb.stores.get("projects")!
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
      { ...base, handle: { name: "plain object" } }
    ]
    bad.forEach((record, i) => store.set(`bad-${i}`, record))
    expect((await listRecentProjects()).map(p => p.id)).toEqual([good])
  })

  it("accepts a valid record that carries the renamed flag", async () => {
    idb.stores.set("projects", new Map())
    await listRecentProjects()
    idb.stores.get("projects")!.set("r", {
      id: "r",
      name: "R",
      renamed: true,
      photoCount: 0,
      updatedAt: 1,
      handle: new FakeDirectoryHandle("R")
    })
    expect((await listRecentProjects()).map(p => p.id)).toEqual(["r"])
  })

  it("lists nothing when the browser cannot hold folder handles", async () => {
    await saveRecentProject(dir("a"), 1)
    stubGlobal("FileSystemDirectoryHandle", undefined)
    expect(await listRecentProjects()).toEqual([])
  })

  describe("when storage is unavailable", () => {
    beforeEach(() => {
      vi.spyOn(console, "warn").mockImplementation(() => {})
    })

    it("lists nothing and saves nothing instead of throwing", async () => {
      idb.failOpen = new Error("blocked")
      expect(await listRecentProjects()).toEqual([])
      expect(await saveRecentProject(dir("a"), 1)).toBeUndefined()
      expect(console.warn).toHaveBeenCalledTimes(3) // the list, then the save's own list and the save
    })

    it("reports a failed or aborted transaction as an empty list", async () => {
      idb.failTransaction = "error"
      expect(await listRecentProjects()).toEqual([])
      idb.failTransaction = "abort"
      expect(await listRecentProjects()).toEqual([])
      expect(idb.opened).toBe(idb.closed)
    })

    it("lets rename and remove fail loudly, the caller decides", async () => {
      const id = (await saveRecentProject(dir("a"), 1))!
      idb.failTransaction = "error"
      await expect(removeRecentProject(id)).rejects.toThrow("transaction failed")
    })
  })
})
