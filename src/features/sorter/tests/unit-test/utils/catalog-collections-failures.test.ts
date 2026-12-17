import { beforeEach, describe, expect, it, vi } from "bun:test"

import type { Catalog } from "@/shared/lib/catalog"
import { readCatalog, updateCatalog } from "../../../services/catalog.service"
import {
  applyCollectionPlan,
  planCollectionSync,
  syncFolderCollections,
  type FolderRef
} from "../../../utils/catalog-collections.utils"
import { asHandle, bytes, makeDir, type FakeDir } from "./fake-fs"

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {})
})

const catalogOf = async (root: FakeDir) => (await readCatalog(asHandle(root))).catalog as Catalog

/** A project with a folder "Good" holding a.jpg and a root file b.jpg known to the catalog, synced once. */
const base = async () => {
  const root = makeDir("proj")
  const good = makeDir("Good")
  root.dirs.set("Good", good)
  const folder: FolderRef = { id: "f-good", name: "Good", dirHandle: asHandle(good) }
  good.files.set("a.jpg", bytes(1000, 1, "a.jpg"))
  root.files.set("b.jpg", bytes(1200, 2, "b.jpg"))
  await updateCatalog(asHandle(root), c => {
    c.files.rootB = {
      path: "b.jpg",
      size: 1200,
      mtime: 0,
      fp: "x",
      rating: 0,
      colorLabel: null,
      flag: null,
      keywords: []
    }
    return c
  })
  const { snapshots } = await syncFolderCollections(asHandle(root), [folder])
  return { root, good, folder, snapshots }
}

const rename = async (root: FakeDir, name: string) => {
  await updateCatalog(asHandle(root), c => {
    c.collections[0].name = name
    return c
  })
}

describe("writing the folder collections", () => {
  it("leaves a file out when it cannot be read right now", async () => {
    const { root, good, folder } = await base()
    const values = good.values
    good.values = async function* () {
      yield* values()
      yield { kind: "file", name: "ghost.jpg", getFile: () => Promise.reject(new Error("locked")) }
    }
    const { result, snapshots } = await syncFolderCollections(asHandle(root), [folder])
    expect(result).toBe("written")
    expect(snapshots["f-good"].fileIds).toHaveLength(1)
    expect((await catalogOf(root)).collections[0].fileIds).toHaveLength(1)
  })

  it("keeps the same members when nothing changed", async () => {
    const { root, folder, snapshots } = await base()
    const before = await catalogOf(root)
    const again = await syncFolderCollections(asHandle(root), [folder])
    expect(again.snapshots["f-good"]).toEqual(snapshots["f-good"])
    expect((await catalogOf(root)).collections).toEqual(before.collections)
  })

  it("renames the collection when the folder was renamed in NATA", async () => {
    const { root, good, folder } = await base()
    const renamed = { ...folder, name: "Best" }
    root.dirs.delete("Good")
    root.dirs.set("Best", good)
    const { snapshots } = await syncFolderCollections(asHandle(root), [renamed])
    expect(snapshots["f-good"].name).toBe("Best")
    expect((await catalogOf(root)).collections[0].name).toBe("Best")
  })

  it("never throws when a folder cannot be listed: the sort goes on, nothing is written", async () => {
    const { root, good, folder } = await base()
    good.values = () => {
      throw new Error("permission lost")
    }
    expect(await syncFolderCollections(asHandle(root), [folder])).toEqual({ result: "failed", snapshots: {} })
    expect(console.warn).toHaveBeenCalled()
  })
})

describe("applying another app's changes when things go wrong", () => {
  it("renames with the browser's native move() and follows the catalog paths", async () => {
    const { root, good, folder, snapshots } = await base()
    Object.assign(good, {
      move: async (to: string) => {
        root.dirs.delete(good.name)
        good.name = to
        root.dirs.set(to, good)
      }
    })
    await rename(root, "Best")
    const plan = planCollectionSync(await catalogOf(root), [folder], snapshots)
    const res = await applyCollectionPlan(asHandle(root), plan, [folder], "copy")
    expect(res.failed).toBe(0)
    expect(res.renamed["f-good"].name).toBe("Best")
    expect([...root.dirs.keys()]).toEqual(["Best"])
    expect(
      Object.values((await catalogOf(root)).files)
        .map(f => f.path)
        .sort()
    ).toEqual(["Best/a.jpg", "b.jpg"])
  })

  it("does not rename onto a directory that already exists and counts it as failed", async () => {
    const { root, folder, snapshots } = await base()
    await rename(root, "Best")
    root.dirs.set("Best", makeDir("Best")) // appeared after the plan was made
    const plan = planCollectionSync(await catalogOf(root), [folder], snapshots)
    plan.renames[0].conflict = null
    const res = await applyCollectionPlan(asHandle(root), plan, [folder], "copy")
    expect(res.failed).toBe(1)
    expect(res.renamed).toEqual({})
    expect(root.dirs.has("Good")).toBe(true)
  })

  it("counts a file it cannot take out of a folder and goes on", async () => {
    const { root, good, folder, snapshots } = await base()
    await updateCatalog(asHandle(root), c => {
      c.collections[0].fileIds = []
      return c
    })
    const plan = planCollectionSync(await catalogOf(root), [folder], snapshots)
    expect(plan.removals).toHaveLength(1)
    good.files.delete("a.jpg") // gone before it could be handled
    const res = await applyCollectionPlan(asHandle(root), plan, [folder], "copy")
    expect(res.failed).toBe(1)
    expect(res.unsorted).toEqual([])
  })

  it("counts a file it cannot add to a folder and goes on", async () => {
    const { root, folder, snapshots } = await base()
    await updateCatalog(asHandle(root), c => {
      c.collections[0].fileIds.push("rootB")
      return c
    })
    const plan = planCollectionSync(await catalogOf(root), [folder], snapshots)
    expect(plan.adds).toHaveLength(1)
    root.files.delete("b.jpg")
    const res = await applyCollectionPlan(asHandle(root), plan, [folder], "copy")
    expect(res.failed).toBe(1)
    expect(res.sorted).toEqual({})
  })

  it("still reports the disk changes when the catalog paths cannot be updated", async () => {
    const { root, good, folder, snapshots } = await base()
    await updateCatalog(asHandle(root), c => {
      c.collections[0].fileIds.push("rootB")
      return c
    })
    const plan = planCollectionSync(await catalogOf(root), [folder], snapshots)
    const getFileHandle = root.getFileHandle
    root.getFileHandle = async (name, opts) => {
      if (opts?.create) throw new Error("read-only disk")
      return getFileHandle(name, opts)
    }
    const res = await applyCollectionPlan(asHandle(root), plan, [folder], "cut")
    expect(res.failed).toBe(0)
    expect(res.sorted).toEqual({ "b.jpg": "f-good" })
    expect(good.files.has("b.jpg")).toBe(true)
    expect(console.warn).toHaveBeenCalledWith("[Catalog] could not update the catalog paths:", expect.any(Error))
  })
})
