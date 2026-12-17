import "@/test/node-env"
import { describe, expect, it } from "bun:test"

import type { Catalog } from "../../../catalog/catalog"
import { CATALOG_FILENAME, readCatalog, updateCatalog } from "@/core/project"
import { fingerprint } from "../../../catalog/fingerprint"
import { writeMarks } from "../../../catalog/marks.service"
import {
  applyCollectionPlan,
  planCollectionSync,
  planSize,
  syncFolderCollections,
  type FolderRef
} from "../../collections"
import { asHandle, bytes, makeDir, type FakeDir } from "@/test/catalog-fake-fs"

const catalogOf = async (root: FakeDir) => (await readCatalog(asHandle(root))).catalog as Catalog

const setup = () => {
  const root = makeDir("proj")
  const good = makeDir("Good")
  root.dirs.set("Good", good)
  const folder: FolderRef = { id: "f-good", name: "Good", dirHandle: asHandle(good) }
  return { root, good, folder }
}

describe("folder collections: NATA writes them from the directories", () => {
  it("one collection per folder, its members the files in the directory", async () => {
    const { root, good, folder } = setup()
    good.files.set("a.jpg", bytes(1000, 1, "a.jpg"))
    good.files.set("b.jpg", bytes(1000, 2, "b.jpg"))
    good.files.set("notes.txt", bytes(10, 3, "notes.txt"))

    const { result, snapshots } = await syncFolderCollections(asHandle(root), [folder])

    expect(result).toBe("written")
    const c = await catalogOf(root)
    expect(c.collections).toHaveLength(1)
    const k = c.collections[0]
    expect(k).toMatchObject({ id: "f-good", name: "Good" })
    expect(k.fileIds.map(id => c.files[id].path).sort()).toEqual(["Good/a.jpg", "Good/b.jpg"])
    expect(snapshots["f-good"]).toEqual({ name: "Good", fileIds: k.fileIds })
  })

  it("a rating followed at once by a sort: the copy gets the rating (catalog actions keep the user's order)", async () => {
    const { root, good, folder } = setup()
    const original = bytes(1000, 7, "a.jpg")
    root.files.set("a.jpg", original)
    good.files.set("a.jpg", original) // the copy the sort just made
    // Neither is awaited before the next starts, as when Shift+4 is followed by a click on a folder.
    const rated = writeMarks(asHandle(root), [
      { path: "a.jpg", file: original, marks: { rating: 4, colorLabel: null, flag: null } }
    ])
    const synced = syncFolderCollections(asHandle(root), [folder])
    await Promise.all([rated, synced])
    const c = await catalogOf(root)
    const byPath = new Map(Object.values(c.files).map(f => [f.path, f]))
    expect(byPath.get("a.jpg")?.rating).toBe(4)
    expect(byPath.get("Good/a.jpg")?.rating).toBe(4)
  })

  it("a copy's new entry takes the marks of its original", async () => {
    const { root, good, folder } = setup()
    const original = bytes(1000, 7, "a.jpg")
    root.files.set("a.jpg", original)
    const fp = await fingerprint(original)
    await updateCatalog(asHandle(root), c => {
      c.files.orig = {
        path: "a.jpg",
        size: 1000,
        mtime: 0,
        fp,
        rating: 4,
        colorLabel: "red",
        flag: "pick",
        keywords: ["x"]
      }
      return c
    })
    good.files.set("a.jpg", bytes(1000, 7, "a.jpg"))

    await syncFolderCollections(asHandle(root), [folder])

    const c = await catalogOf(root)
    const copy = Object.values(c.files).find(f => f.path === "Good/a.jpg")!
    expect(copy).toMatchObject({ rating: 4, colorLabel: "red", flag: "pick", keywords: ["x"] })
  })

  it("a copy's new entry also carries the source of its original", async () => {
    const { root, good, folder } = setup()
    const original = bytes(1000, 7, "a.jpg")
    root.files.set("a.jpg", original)
    const source = { path: "raw/a.cr3", fp: "9:aa:bb:cc", app: "rona-photo" }
    const fp = await fingerprint(original)
    await updateCatalog(asHandle(root), c => {
      c.files.orig = {
        path: "a.jpg",
        size: 1000,
        mtime: 0,
        fp,
        rating: 0,
        colorLabel: null,
        flag: null,
        keywords: [],
        source
      }
      return c
    })
    good.files.set("a.jpg", bytes(1000, 7, "a.jpg"))

    await syncFolderCollections(asHandle(root), [folder])

    const c = await catalogOf(root)
    expect(Object.values(c.files).find(f => f.path === "Good/a.jpg")!.source).toEqual(source)
    expect(c.files.orig.source).toEqual(source)
  })

  it("removes the collection of a deleted folder and the entries of deleted copies", async () => {
    const { root, good, folder } = setup()
    good.files.set("a.jpg", bytes(1000, 1, "a.jpg"))
    await syncFolderCollections(asHandle(root), [folder])
    good.files.delete("a.jpg")

    await syncFolderCollections(asHandle(root), [], { removedIds: ["f-good"], dropPaths: ["Good/a.jpg"] })

    const c = await catalogOf(root)
    expect(c.collections).toEqual([])
    expect(Object.values(c.files).some(f => f.path === "Good/a.jpg")).toBe(false)
  })
})

describe("folder collections: another app's changes", () => {
  const base = async () => {
    const { root, good, folder } = setup()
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

  it("nothing changed: nothing to apply", async () => {
    const { root, folder, snapshots } = await base()
    const plan = planCollectionSync(await catalogOf(root), [folder], snapshots)
    expect(planSize(plan) + plan.renames.length).toBe(0)
  })

  it("a folder never written has no plan (it is written from its directory)", async () => {
    const { root, folder } = await base()
    expect(planSize(planCollectionSync(await catalogOf(root), [folder], {}))).toBe(0)
  })

  it("rename, add and take out are found; a file put there from outside stays a member", async () => {
    const { root, good, folder, snapshots } = await base()
    good.files.set("os.jpg", bytes(900, 9, "os.jpg")) // dropped in by the OS: not a change from another app
    await updateCatalog(asHandle(root), c => {
      const k = c.collections[0]
      k.name = "Best"
      k.fileIds = ["rootB"] // a.jpg taken out, b.jpg added
      return c
    })

    const plan = planCollectionSync(await catalogOf(root), [folder], snapshots)

    expect(plan.renames).toEqual([{ folderId: "f-good", from: "Good", to: "Best", conflict: null }])
    expect(plan.adds).toEqual([{ folderId: "f-good", fileId: "rootB", path: "b.jpg" }])
    expect(plan.removals.map(r => r.path)).toEqual(["Good/a.jpg"])
    expect(plan.removed).toEqual([])
  })

  it("a name that cannot be a directory is a conflict with the code of its reason", async () => {
    const { root, folder, snapshots } = await base()
    for (const [name, conflict, conflictParams] of [
      ["a/b", "folderName.illegalChars", undefined],
      ["con", "folderName.reserved", { name: "con" }]
    ] as const) {
      await updateCatalog(asHandle(root), c => {
        c.collections[0].name = name
        return c
      })
      const [rename] = planCollectionSync(await catalogOf(root), [folder], snapshots).renames
      expect(rename).toEqual({ folderId: "f-good", from: "Good", to: name, conflict, conflictParams })
    }
  })

  it("a deleted collection removes the folder; a name in use is a conflict", async () => {
    const { root, folder, snapshots } = await base()
    const other = { id: "f-best", name: "Best" }
    await updateCatalog(asHandle(root), c => {
      c.collections[0].name = "best"
      return c
    })
    const renamed = planCollectionSync(await catalogOf(root), [folder, other], snapshots)
    expect(renamed.renames[0].conflict).toBe("exists")
    expect(planSize(renamed)).toBe(0)

    await updateCatalog(asHandle(root), c => {
      c.collections = []
      return c
    })
    const removed = planCollectionSync(await catalogOf(root), [folder], snapshots)
    expect(removed.removed).toEqual([{ folderId: "f-good", name: "Good" }])
  })

  it("applying renames the directory, copies the added file in and moves a taken-out file back", async () => {
    const { root, good, folder, snapshots } = await base()
    await updateCatalog(asHandle(root), c => {
      c.collections[0].name = "Best"
      c.collections[0].fileIds = ["rootB"]
      return c
    })
    const plan = planCollectionSync(await catalogOf(root), [folder], snapshots)

    const res = await applyCollectionPlan(asHandle(root), plan, [folder], "copy")

    expect(res.failed).toBe(0)
    expect(root.dirs.has("Good")).toBe(false)
    const best = root.dirs.get("Best")!
    expect([...best.files.keys()]).toEqual(["b.jpg"]) // a.jpg had no original at the root: moved back
    expect(root.files.has("a.jpg")).toBe(true)
    expect(root.files.has("b.jpg")).toBe(true) // copied, the original stays
    expect(res.renamed["f-good"].name).toBe("Best")
    expect(res.sorted).toEqual({ "b.jpg": "f-good" })
    const c = await catalogOf(root)
    expect(
      Object.values(c.files)
        .map(f => f.path)
        .sort()
    ).toEqual(["a.jpg", "b.jpg"])
    expect(good.files.size).toBe(0)
  })

  it("renaming a folder falls back to moving the files when move() throws (Chrome on Android)", async () => {
    const { root, good, folder, snapshots } = await base()
    const fail = () => Promise.reject(new DOMException("no", "InvalidStateError"))
    Object.assign(good, { move: fail })
    const getFileHandle = good.getFileHandle
    good.getFileHandle = async (n, o) => Object.assign((await getFileHandle(n, o)) as object, { move: fail })
    await updateCatalog(asHandle(root), c => {
      c.collections[0].name = "Best"
      return c
    })
    const plan = planCollectionSync(await catalogOf(root), [folder], snapshots)

    const res = await applyCollectionPlan(asHandle(root), plan, [folder], "copy")

    expect(res.failed).toBe(0)
    expect(root.dirs.has("Good")).toBe(false)
    expect([...root.dirs.get("Best")!.files.keys()]).toEqual(["a.jpg"])
  })

  it("renaming a folder with subfolders moves the whole tree and removes the old directory", async () => {
    const { root, good, folder, snapshots } = await base()
    const sub = makeDir("exports")
    sub.files.set("e.jpg", bytes(500, 9, "e.jpg"))
    const deep = makeDir("deep")
    deep.files.set("d.txt", bytes(5, 1, "d.txt"))
    sub.dirs.set("deep", deep)
    good.dirs.set("exports", sub)
    await updateCatalog(asHandle(root), c => {
      c.collections[0].name = "Best"
      return c
    })
    const plan = planCollectionSync(await catalogOf(root), [folder], snapshots)

    const res = await applyCollectionPlan(asHandle(root), plan, [folder], "copy")

    expect(res.failed).toBe(0)
    expect(root.dirs.has("Good")).toBe(false)
    const best = root.dirs.get("Best")!
    expect([...best.files.keys()]).toEqual(["a.jpg"])
    expect([...best.dirs.get("exports")!.files.keys()]).toEqual(["e.jpg"])
    expect([...best.dirs.get("exports")!.dirs.get("deep")!.files.keys()]).toEqual(["d.txt"])
  })

  it("a copy taken out is deleted only when its identical original is at the root", async () => {
    const { root, good, folder } = setup()
    root.files.set("a.jpg", bytes(1000, 1, "a.jpg"))
    good.files.set("a.jpg", bytes(1000, 1, "a.jpg"))
    const { snapshots } = await syncFolderCollections(asHandle(root), [folder])
    await updateCatalog(asHandle(root), c => {
      c.collections[0].fileIds = []
      return c
    })
    const plan = planCollectionSync(await catalogOf(root), [folder], snapshots)

    const res = await applyCollectionPlan(asHandle(root), plan, [folder], "copy")

    expect(res.unsorted).toEqual([{ key: "a.jpg", folderId: "f-good" }])
    expect(good.files.size).toBe(0)
    expect([...root.files.keys()].filter(n => n.endsWith(".jpg"))).toEqual(["a.jpg"])
  })

  it("cut mode moves an added file in and its entry follows it", async () => {
    const { root, folder, snapshots } = await base()
    await updateCatalog(asHandle(root), c => {
      c.collections[0].fileIds.push("rootB")
      return c
    })
    const plan = planCollectionSync(await catalogOf(root), [folder], snapshots)

    await applyCollectionPlan(asHandle(root), plan, [folder], "cut")

    expect(root.files.has("b.jpg")).toBe(false)
    expect(root.dirs.get("Good")!.files.has("b.jpg")).toBe(true)
    expect((await catalogOf(root)).files.rootB.path).toBe("Good/b.jpg")
    expect(root.files.has(CATALOG_FILENAME)).toBe(true)
  })
})
