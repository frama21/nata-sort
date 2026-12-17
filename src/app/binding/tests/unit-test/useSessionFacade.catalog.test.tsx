import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import { fingerprint } from "@/core/project"
import { stubGetter, stubGlobal } from "@/test/globals"
import { waitUntil } from "@/test/wait"
import {
  FakeDir,
  asDir,
  dbJson,
  folderRow,
  installHookFakes,
  makeProject,
  overrides,
  readDb,
  recordStatuses,
  resetFakes,
  silenceConsole
} from "@/test/sorter-hooks-fakes"

await installHookFakes()
const { useSessionFacade } = await import("../../useSessionFacade")
const { NO_FILTER } = await import("@/core/session")

const CAT = ".creative-suite.json"
const BAK = ".creative-suite.json.bak"

let statuses: ReturnType<typeof recordStatuses>
beforeEach(() => {
  statuses = recordStatuses()
  silenceConsole()
  localStorage.clear()
})
afterEach(() => {
  statuses.stop()
  resetFakes()
})

const settle = () => act(async () => void (await new Promise(r => setTimeout(r, 40))))

const catalogJson = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    app: "creative-suite",
    schemaVersion: 1,
    revision: 1,
    updatedAt: "2026-01-01T00:00:00.000Z",
    writer: { app: "rona-photo", version: "1" },
    files: {},
    collections: [],
    ext: {},
    ...over
  })
const readCat = async (dir: FakeDir) => JSON.parse(await dir.files.get(CAT)!.text())

const fileAt = (dir: FakeDir, path: string) => {
  const parts = path.split("/")
  const folder = parts.slice(0, -1).reduce<FakeDir>((d, p) => d.dirs.get(p) as FakeDir, dir)
  return folder.files.get(parts[parts.length - 1])!
}

/** A catalog entry for the file at `path`, with its real fingerprint. */
const entry = async (dir: FakeDir, path: string, over: Record<string, unknown> = {}) => {
  const file = await fileAt(dir, path).getFile()
  return {
    path,
    size: file.size,
    mtime: file.lastModified,
    fp: await fingerprint(file),
    rating: 0,
    colorLabel: null,
    flag: null,
    keywords: [],
    ...over
  }
}

const open = async (dir: FakeDir) => {
  stubGlobal("showDirectoryPicker", async () => asDir(dir))
  const view = renderHook(() => useSessionFacade())
  await act(async () => {
    await view.result.current.loadDirectory()
  })
  await settle()
  return view
}
type View = Awaited<ReturnType<typeof open>>

/** Another app rewrites the catalog file. */
interface LooseCatalog {
  writer: { app: string; version: string }
  revision: number
  files: Record<string, { rating: number }>
  collections: { name: string }[]
}
const otherAppWrites = async (dir: FakeDir, change: (c: LooseCatalog) => void) => {
  const c = (await readCat(dir)) as LooseCatalog
  change(c)
  c.revision += 1
  const writable = await dir.files.get(CAT)!.createWritable()
  await writable.write(JSON.stringify(c))
  await writable.close()
}
const comeBack = async () => {
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"))
    await new Promise(r => setTimeout(r, 60))
  })
}

describe("useSessionFacade: marks", () => {
  it("shows the marks of the catalog and changes them with a toggle, writing the catalog", async () => {
    const dir = makeProject(["a.jpg", "b.jpg"])
    dir.addFile(CAT, catalogJson({ files: { id1: await entry(dir, "a.jpg", { rating: 4 }) } }))
    const view = await open(dir)
    expect(view.result.current.catalogMarks.get("a.jpg")).toEqual({ rating: 4, colorLabel: null, flag: null })
    expect(view.result.current.catalogWritable).toBe(true)

    act(() => view.result.current.applyCatalogAction({ kind: "rating", value: 4 }))
    // Clearing the last mark leaves no entry, as a fresh read of the catalog would.
    expect(view.result.current.catalogMarks.has("a.jpg")).toBe(false)
    await waitUntil(async () => expect((await readCat(dir)).files.id1.rating).toBe(0))

    act(() => view.result.current.applyCatalogAction({ kind: "label", value: "red" }))
    await waitUntil(async () => expect((await readCat(dir)).files.id1.colorLabel).toBe("red"))
    act(() => view.result.current.applyCatalogAction({ kind: "flag", value: "pick" }))
    await waitUntil(async () => expect((await readCat(dir)).files.id1.flag).toBe("pick"))
    expect(view.result.current.catalogMarks.get("a.jpg")).toEqual({ rating: 0, colorLabel: "red", flag: "pick" })
  })

  it("marks the whole selection with one decision taken from the photo in view", async () => {
    const dir = makeProject(["a.jpg", "b.jpg", "c.jpg"])
    const view = await open(dir)
    act(() => {
      view.result.current.toggleSelect(0)
      view.result.current.toggleSelect(1)
    })
    act(() => view.result.current.applyCatalogAction({ kind: "rating", value: 3 }))
    await waitUntil(() => expect(view.result.current.catalogMarks.size).toBe(2))
    await waitUntil(async () => {
      const files = Object.values((await readCat(dir)).files) as { rating: number }[]
      expect(files.map(f => f.rating)).toEqual([3, 3])
    })
    // The photo in view is not selected: the first selected one decides.
    act(() => view.result.current.goToIndex(2))
    act(() => view.result.current.applyCatalogAction({ kind: "rating", value: 3 }))
    await waitUntil(() => expect(view.result.current.catalogMarks.size).toBe(0))
  })

  it("does nothing without a project, a photo in view, or a writable catalog", async () => {
    const closed = renderHook(() => useSessionFacade())
    act(() => closed.result.current.applyCatalogAction({ kind: "flag", value: "pick" }))
    expect(closed.result.current.catalogMarks.size).toBe(0)

    const dir = makeProject(["a.jpg"])
    dir.addFile(CAT, catalogJson({ schemaVersion: 3 }))
    const view = await open(dir)
    expect(view.result.current.catalogWritable).toBe(false)
    act(() => view.result.current.applyCatalogAction({ kind: "flag", value: "pick" }))
    expect(view.result.current.catalogMarks.size).toBe(0)
  })

  it("sets explicit values for the AI agent and says how the write ended", async () => {
    const dir = makeProject(["a.jpg", "b.jpg"])
    const view = await open(dir)
    let result: unknown
    await act(async () => {
      result = await view.result.current.setMarksOf(["a.jpg", "b.jpg"], { rating: 5 })
    })
    expect(result).toBe("written")
    expect([...view.result.current.catalogMarks.values()].map(m => m.rating)).toEqual([5, 5])
    await act(async () => {
      result = await view.result.current.setMarksOf(["nobody.jpg"], { rating: 1 })
    })
    expect(result).toBe("skipped")
    const closed = renderHook(() => useSessionFacade())
    await act(async () => {
      result = await closed.result.current.setMarksOf(["a.jpg"], { rating: 1 })
    })
    expect(result).toBe("skipped")
  })

  it("says so and takes the marks back from the catalog when it could not be written", async () => {
    const dir = makeProject(["a.jpg"])
    const view = await open(dir)
    overrides.writeMarks = (async () => "failed") as never
    await act(async () => void (await view.result.current.setMarksOf(["a.jpg"], { rating: 2 })))
    await settle()
    expect(statuses.messages()).toContain("Could not update the shared catalog. Your files are fine.")
    expect(view.result.current.catalogMarks.size).toBe(0)
    // Said once per project.
    statuses.log.length = 0
    await act(async () => void (await view.result.current.setMarksOf(["a.jpg"], { rating: 2 })))
    expect(statuses.messages()).not.toContain("Could not update the shared catalog. Your files are fine.")
  })

  it("stops marking when the catalog turns out to be read-only or damaged", async () => {
    const dir = makeProject(["a.jpg"])
    const view = await open(dir)
    overrides.writeMarks = (async () => "readonly") as never
    await act(async () => void (await view.result.current.setMarksOf(["a.jpg"], { rating: 2 })))
    expect(view.result.current.catalogWritable).toBe(false)
    expect(statuses.messages()).toContain("The shared catalog is from a newer version, so NATA only reads it.")
  })
})

describe("useSessionFacade: the filter", () => {
  const rated = async () => {
    const dir = makeProject(["a.jpg", "b.jpg", "c.jpg", "d.jpg"])
    dir.addFile(
      CAT,
      catalogJson({
        files: {
          ia: await entry(dir, "a.jpg", { rating: 5 }),
          ic: await entry(dir, "c.jpg", { rating: 4, flag: "pick" })
        }
      })
    )
    return { dir, view: await open(dir) }
  }

  it("narrows what is in view, moves the current photo and the selection into it, and remembers the choice", async () => {
    const { view } = await rated()
    act(() => view.result.current.toggleSelect(0))
    act(() => view.result.current.toggleSelect(1))
    act(() => view.result.current.goToIndex(1))
    act(() => view.result.current.setFilter({ ...NO_FILTER, rating: 4 }))
    expect(view.result.current.visible).toEqual([0, 2])
    expect(view.result.current.currentIndex).toBe(2)
    expect([...view.result.current.selectedKeys]).toEqual(["a.jpg"])
    expect(localStorage.getItem(`nata.filter.${view.result.current.projectId}`)).toContain('"rating":4')

    act(() => view.result.current.setFilter(NO_FILTER))
    expect(view.result.current.visible).toEqual([0, 1, 2, 3])
    expect(localStorage.getItem(`nata.filter.${view.result.current.projectId}`)).toBeNull()
  })

  it("walks only over the photos in view", async () => {
    const { view } = await rated()
    act(() => view.result.current.setFilter({ ...NO_FILTER, flag: "pick" }))
    expect(view.result.current.currentIndex).toBe(2)
    act(() => view.result.current.navigatePhoto("next"))
    expect(view.result.current.currentIndex).toBe(2)
    act(() => view.result.current.setFilter({ ...NO_FILTER, rating: 5 }))
    expect(view.result.current.currentIndex).toBe(0)
  })

  it("keeps the current photo when nothing passes the filter", async () => {
    const { view } = await rated()
    act(() => view.result.current.setFilter({ ...NO_FILTER, labels: ["purple"] }))
    expect(view.result.current.visible).toEqual([])
    expect(view.result.current.currentIndex).toBe(0)
    act(() => view.result.current.toggleSelectAll())
    expect(view.result.current.selectedKeys.size).toBe(0)
  })

  it("lets a photo that was just marked out of the filter stay until the user moves on", async () => {
    const { view } = await rated()
    act(() => view.result.current.setFilter({ ...NO_FILTER, rating: 5 }))
    act(() => view.result.current.applyCatalogAction({ kind: "rating", value: 5 }))
    await waitUntil(() => expect(view.result.current.catalogMarks.has("a.jpg")).toBe(false))
    expect(view.result.current.visible).toEqual([0])
    act(() => view.result.current.goToIndex(0))
    expect(view.result.current.visible).toEqual([])
  })

  it("filters by what is not sorted yet and leaves the pinned photo when moving", async () => {
    const dir = makeProject(["a.jpg", "b.jpg"])
    dir.addDir("Keep")
    dir.addFile(".nata-sort-db.json", dbJson({ folders: [folderRow("f1", "Keep", "1")] }))
    const view = await open(dir)
    act(() => view.result.current.setFilter({ ...NO_FILTER, unsorted: true }))
    await act(async () => view.result.current.assignPhotoToFolder(0, "f1"))
    expect(view.result.current.visible).toEqual([1])
    expect(view.result.current.currentIndex).toBe(1)
  })

  it("is restored for the same project and left behind with it", async () => {
    const { view } = await rated()
    act(() => view.result.current.setFilter({ ...NO_FILTER, rating: 4 }))
    const id = view.result.current.projectId!
    act(() => view.result.current.closeProject())
    expect(view.result.current.filter).toEqual(NO_FILTER)
    expect(localStorage.getItem(`nata.filter.${id}`)).toContain('"rating":4')
  })
})

describe("useSessionFacade: a newer or damaged catalog", () => {
  it("opens a newer catalog read-only, with a note shown once", async () => {
    const dir = makeProject(["a.jpg"])
    dir.addFile(CAT, catalogJson({ schemaVersion: 3, files: {} }))
    const view = await open(dir)
    expect(view.result.current.catalogWritable).toBe(false)
    expect(view.result.current.catalogDamage).toBeNull()
    expect(statuses.messages()).toContain("The shared catalog is from a newer version, so NATA only reads it.")
  })

  it("offers the way out of a damaged catalog, and a restore from the backup", async () => {
    const dir = makeProject(["a.jpg"])
    dir.addFile(CAT, "{ not json")
    dir.addFile(BAK, catalogJson({ writer: { app: "nata-sort", version: "1" } }))
    const view = await open(dir)
    expect(view.result.current.catalogDamage).toEqual({ backup: true, hidden: false })
    expect(view.result.current.catalogWritable).toBe(false)

    act(() => view.result.current.dismissCatalogDamage())
    expect(view.result.current.catalogDamage?.hidden).toBe(true)

    await act(async () => view.result.current.recoverCatalog())
    expect(view.result.current.catalogDamage).toBeNull()
    expect(view.result.current.catalogWritable).toBe(true)
    expect(statuses.messages()).toContain("Catalog restored")
    expect((await readCat(dir)).app).toBe("creative-suite")
    expect([...dir.files.keys()].some(n => n.startsWith(".creative-suite.corrupt-"))).toBe(true)
  })

  it("starts a new catalog when there is no usable backup", async () => {
    const dir = makeProject(["a.jpg"])
    dir.addFile(CAT, "garbage")
    const view = await open(dir)
    expect(view.result.current.catalogDamage).toEqual({ backup: false, hidden: false })
    await act(async () => view.result.current.recoverCatalog())
    await settle()
    expect(statuses.messages()).toContain("New catalog started")
    expect(view.result.current.catalogDamage).toBeNull()
  })

  it("stays quiet when the catalog turned out not to be damaged, and says so when the repair fails", async () => {
    const dir = makeProject(["a.jpg"])
    dir.addFile(CAT, "garbage")
    const view = await open(dir)
    overrides.recoverCatalog = (async () => "ok") as never
    await act(async () => view.result.current.recoverCatalog())
    expect(statuses.messages()).not.toContain("Catalog restored")
    overrides.recoverCatalog = (async () => {
      throw new Error("read-only disk")
    }) as never
    await act(async () => view.result.current.recoverCatalog())
    expect(statuses.messages()).toContain("Could not repair the shared catalog. Your files are fine.")
  })

  it("has nothing to repair without a project, and nothing to hide without damage", async () => {
    const view = renderHook(() => useSessionFacade())
    await act(async () => view.result.current.recoverCatalog())
    act(() => view.result.current.dismissCatalogDamage())
    expect(view.result.current.catalogDamage).toBeNull()
  })

  it("opens normally when the catalog cannot be read at all", async () => {
    overrides.reconcileOnOpen = (async () => {
      throw new Error("denied")
    }) as never
    const view = await open(makeProject(["a.jpg"]))
    expect(view.result.current.photos).toHaveLength(1)
    expect(view.result.current.error).toBeNull()
  })

  it("ignores the answer about a damaged catalog once the project was closed", async () => {
    const dir = makeProject(["a.jpg"])
    dir.addFile(CAT, "garbage")
    let release: (v: boolean) => void = () => {}
    overrides.hasValidBackup = (() => new Promise<boolean>(r => (release = r))) as never
    const view = await open(dir)
    act(() => view.result.current.closeProject())
    release(true)
    await settle()
    expect(view.result.current.catalogDamage).toBeNull()
  })
})

describe("useSessionFacade: files that moved outside NATA", () => {
  /** `a.jpg` is in the root and in `Keep`; the catalog knows an entry at a path that is gone. */
  const ambiguous = async () => {
    const dir = makeProject(["a.jpg"])
    const keep = dir.addDir("Keep")
    keep.addFile("a.jpg", "content of a.jpg")
    const e = await entry(dir, "a.jpg", { path: "old/a.jpg", rating: 3 })
    dir.addFile(CAT, catalogJson({ files: { lost: e } }))
    dir.addFile(".nata-sort-db.json", dbJson({ folders: [folderRow("f1", "Keep", "1")] }))
    const view = await open(dir)
    return { dir, view }
  }

  it("asks which file an entry is when several look the same, and writes the answer", async () => {
    const { dir, view } = await ambiguous()
    expect(view.result.current.catalogAmbiguities.map(a => a.id)).toEqual(["lost"])
    expect(view.result.current.catalogAmbiguities[0].candidates.map(c => c.path).sort()).toEqual([
      "Keep/a.jpg",
      "a.jpg"
    ])
    await act(async () => view.result.current.resolveCatalogAmbiguity("lost", "Keep/a.jpg"))
    await settle()
    expect(view.result.current.catalogAmbiguities).toEqual([])
    expect((await readCat(dir)).files.lost.path).toBe("Keep/a.jpg")
  })

  it("marks the entry missing when the user says none of these", async () => {
    const { dir, view } = await ambiguous()
    await act(async () => view.result.current.resolveCatalogAmbiguity("lost", null))
    await settle()
    expect((await readCat(dir)).files.lost.missing).toBe(true)
  })

  it("can ask again later: deferring only hides the question", async () => {
    const { view } = await ambiguous()
    act(() => view.result.current.deferCatalogAmbiguities())
    await settle()
    expect(view.result.current.catalogAmbiguities).toEqual([])
  })

  it("reports a failed answer and ignores one with no project open", async () => {
    const { view } = await ambiguous()
    overrides.resolveAmbiguity = (async () => {
      throw new Error("denied")
    }) as never
    await act(async () => view.result.current.resolveCatalogAmbiguity("lost", null))
    expect(statuses.messages()).toContain("Could not update the shared catalog. Your files are fine.")
    const closed = renderHook(() => useSessionFacade())
    await act(async () => closed.result.current.resolveCatalogAmbiguity("lost", null))
    expect(closed.result.current.catalogAmbiguities).toEqual([])
  })
})

describe("useSessionFacade: the folder collections", () => {
  const withFolder = async (
    extra: (dir: FakeDir) => Promise<Record<string, unknown>> | Record<string, unknown>
  ) => {
    const dir = makeProject(["a.jpg", "b.jpg"])
    const keep = dir.addDir("Keep")
    keep.addFile("c.jpg", "content of c.jpg")
    const { catalog, db } = (await extra(dir)) as {
      catalog?: Record<string, unknown>
      db?: Record<string, unknown>
    }
    if (catalog) dir.addFile(CAT, catalogJson(catalog))
    dir.addFile(".nata-sort-db.json", dbJson({ folders: [folderRow("f1", "Keep", "1")], moveMode: "copy", ...db }))
    return { dir, keep }
  }

  it("writes each sort folder as a collection and remembers what it wrote", async () => {
    const { dir } = await withFolder(() => ({}))
    await open(dir)
    await waitUntil(async () => {
      const c = await readCat(dir)
      expect(c.collections.map((k: { name: string }) => k.name)).toEqual(["Keep"])
      expect(Object.keys((await readDb(dir)).collectionSnapshots)).toEqual(["f1"])
    })
  })

  it("asks before it follows another app that renamed a collection, then renames the directory", async () => {
    const { dir } = await withFolder(async d => ({
      catalog: {
        files: { ic: await entry(d, "Keep/c.jpg") },
        collections: [{ id: "f1", name: "Renamed", fileIds: ["ic"], createdAt: "2026-01-01T00:00:00.000Z" }]
      },
      db: { collectionSnapshots: { f1: { name: "Keep", fileIds: ["ic"] } } }
    }))
    const view = await open(dir)
    expect(view.result.current.collectionPlan?.renames).toMatchObject([
      { folderId: "f1", from: "Keep", to: "Renamed" }
    ])
    await act(async () => view.result.current.applyCollectionChanges())
    await settle()
    expect(dir.dirs.has("Renamed")).toBe(true)
    expect(dir.dirs.has("Keep")).toBe(false)
    expect(view.result.current.folders.map(f => f.name)).toEqual(["Renamed"])
    expect(view.result.current.collectionPlan).toBeNull()
    expect(statuses.messages()).toContain("The sort folders now match the shared catalog.")
  })

  it("adds files another app put into a collection, and takes out the ones it removed", async () => {
    const { dir, keep } = await withFolder(async d => {
      d.dirs.get("Keep")!.addFile("dup.jpg", "content of b.jpg")
      return {
        catalog: {
          files: {
            ia: await entry(d, "a.jpg"),
            idup: await entry(d, "Keep/dup.jpg")
          },
          collections: [{ id: "f1", name: "Keep", fileIds: ["ia"], createdAt: "2026-01-01T00:00:00.000Z" }]
        },
        db: {
          sortedPhotos: { "b.jpg": "f1" },
          collectionSnapshots: { f1: { name: "Keep", fileIds: ["idup"] } }
        }
      }
    })
    const view = await open(dir)
    const plan = view.result.current.collectionPlan!
    expect(plan.adds.map(a => a.path)).toEqual(["a.jpg"])
    expect(plan.removals.map(a => a.path)).toEqual(["Keep/dup.jpg"])
    await act(async () => view.result.current.applyCollectionChanges())
    await settle()
    expect(keep.files.has("a.jpg")).toBe(true)
    expect(keep.files.has("dup.jpg")).toBe(false)
    expect(view.result.current.sortedPhotos).toEqual({ "a.jpg": "f1" })
  })

  it("drops a folder whose collection another app deleted", async () => {
    const { dir } = await withFolder(() => ({
      catalog: { collections: [] },
      db: { collectionSnapshots: { f1: { name: "Keep", fileIds: [] } } }
    }))
    const view = await open(dir)
    expect(view.result.current.collectionPlan?.removed).toEqual([{ folderId: "f1", name: "Keep" }])
    await act(async () => view.result.current.applyCollectionChanges())
    await settle()
    expect(view.result.current.folders).toEqual([])
    expect(dir.dirs.has("Keep")).toBe(true)
  })

  const renamePlan = () =>
    withFolder(async d => ({
      catalog: {
        files: { ic: await entry(d, "Keep/c.jpg") },
        collections: [{ id: "f1", name: "Renamed", fileIds: ["ic"], createdAt: "2026-01-01T00:00:00.000Z" }]
      },
      db: { collectionSnapshots: { f1: { name: "Keep", fileIds: ["ic"] } } }
    }))

  it("says how many changes could not be applied", async () => {
    const { dir } = await renamePlan()
    dir.addDir("Renamed")
    const view = await open(dir)
    await act(async () => view.result.current.applyCollectionChanges())
    await settle()
    expect(statuses.messages()).toContain("1 change could not be applied.")
  })

  it("counts a failure of the whole step and still reopens the project", async () => {
    const { dir } = await renamePlan()
    const view = await open(dir)
    overrides.applyCollectionPlan = (async () => {
      throw new Error("denied")
    }) as never
    await act(async () => view.result.current.applyCollectionChanges())
    await settle()
    expect(statuses.messages()).toContain("1 change could not be applied.")
    expect(view.result.current.photos).toHaveLength(2)
  })

  it("has nothing to apply without a plan", async () => {
    const view = await open(makeProject(["a.jpg"]))
    await act(async () => view.result.current.applyCollectionChanges())
    expect(statuses.messages()).not.toContain("Applying the changes from another app…")
  })
})

describe("useSessionFacade: following another app", () => {
  const folderProject = async () => {
    const dir = makeProject(["a.jpg", "b.jpg"])
    dir.addDir("Keep").addFile("c.jpg", "content of c.jpg")
    dir.addFile(CAT, catalogJson({ writer: { app: "nata-sort", version: "1" } }))
    dir.addFile(".nata-sort-db.json", dbJson({ folders: [folderRow("f1", "Keep", "1")] }))
    return dir
  }
  /** Opens, and waits for the collections NATA writes on open, so the next write is another app's. */
  const openSettled = async (dir: FakeDir): Promise<View> => {
    const view = await open(dir)
    await waitUntil(async () => expect((await readCat(dir)).collections).toHaveLength(1))
    await settle()
    return view
  }

  it("reads marks and notes the writer when another app changed the catalog", async () => {
    const dir = makeProject(["a.jpg"])
    dir.addFile(
      CAT,
      catalogJson({ writer: { app: "nata-sort", version: "1" }, files: { ia: await entry(dir, "a.jpg") } })
    )
    const view = await open(dir)
    await waitUntil(() => expect(view.result.current.catalogWritable).toBe(true))
    await otherAppWrites(dir, c => {
      c.writer = { app: "rona-photo", version: "1" }
      c.files.ia.rating = 2
    })
    await comeBack()
    expect(view.result.current.catalogMarks.get("a.jpg")?.rating).toBe(2)
    expect(statuses.messages()).toContain("Catalog updated by RONA")
    // Its own write is not news.
    statuses.log.length = 0
    await otherAppWrites(dir, c => {
      c.writer = { app: "nata-sort", version: "1" }
    })
    await comeBack()
    expect(statuses.messages()).toEqual([])
  })

  it("names each app that wrote", async () => {
    const dir = makeProject(["a.jpg"])
    dir.addFile(CAT, catalogJson({ writer: { app: "nata-sort", version: "1" } }))
    const view = await open(dir)
    await otherAppWrites(dir, c => {
      c.writer = { app: "kala-video", version: "1" }
    })
    await comeBack()
    expect(statuses.messages()).toContain("Catalog updated by KALA")
    expect(view.result.current.photos).toHaveLength(1)
  })

  it("proposes the changes another app made to the folder collections", async () => {
    const dir = await folderProject()
    const view = await openSettled(dir)
    await otherAppWrites(dir, c => {
      c.writer = { app: "rona-photo", version: "1" }
      c.collections[0].name = "Elsewhere"
    })
    await comeBack()
    expect(view.result.current.collectionPlan?.renames[0]).toMatchObject({ from: "Keep", to: "Elsewhere" })
    // A second look keeps the plan the user already sees.
    const plan = view.result.current.collectionPlan
    await comeBack()
    expect(view.result.current.collectionPlan).toBe(plan)
  })

  it("notes a catalog that became damaged or newer while NATA was in the background", async () => {
    const dir = makeProject(["a.jpg"])
    dir.addFile(CAT, catalogJson({ writer: { app: "nata-sort", version: "1" } }))
    const view = await open(dir)
    await act(async () => {
      const w = await dir.files.get(CAT)!.createWritable()
      await w.write(catalogJson({ schemaVersion: 3 }))
      await w.close()
    })
    await comeBack()
    expect(statuses.messages()).toContain("The shared catalog is from a newer version, so NATA only reads it.")
    expect(view.result.current.photos).toHaveLength(1)
  })

  it("ignores a catalog that disappeared, a read that fails, and a window that is not visible", async () => {
    const dir = makeProject(["a.jpg"])
    dir.addFile(CAT, catalogJson({ writer: { app: "nata-sort", version: "1" } }))
    const view = await open(dir)
    dir.files.delete(CAT)
    await comeBack()
    overrides.readCatalog = (async () => {
      throw new Error("denied")
    }) as never
    await comeBack()
    delete overrides.readCatalog
    stubGetter(document, "visibilityState", () => "hidden")
    await comeBack()
    expect(view.result.current.photos).toHaveLength(1)
  })

  it("does not look at the catalog before the project is open", async () => {
    const view = renderHook(() => useSessionFacade())
    await comeBack()
    expect(view.result.current.photos).toEqual([])
  })
})
