// E5-1 contract: the shared project folder made by the three apps (design-system/lib/suite-fixture) opens in NATA
// as expect.json says. The fixture is copied into an in-memory folder first and never written to.
import "@/test/node-env"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "bun:test"

import { readProjectDb, type DbApp } from "@/shared/lib/project-db"
import type { Catalog } from "@/shared/lib/catalog"
import { isSupportedImage } from "@/features/media"
import { CATALOG_FILENAME, readCatalog } from "../../../services/catalog.service"
import { planCollectionSync, planSize } from "../../../utils/catalog-collections.utils"
import { loadMarks, writeMarks } from "../../../utils/catalog-marks.utils"
import { reconcileOnOpen } from "../../../utils/catalog-track.utils"
import { asHandle, makeDir, type FakeDir } from "../utils/fake-fs"

const FIXTURE = join(process.cwd(), "design-system/lib/suite-fixture")
const expected = JSON.parse(readFileSync(join(FIXTURE, "expect.json"), "utf8"))

const copyDir = (path: string, name: string): FakeDir => {
  const dir = makeDir(name)
  for (const entry of readdirSync(path)) {
    const full = join(path, entry)
    if (statSync(full).isDirectory()) dir.dirs.set(entry, copyDir(full, entry))
    else dir.files.set(entry, new File([readFileSync(full)], entry))
  }
  return dir
}

const open = () => copyDir(join(FIXTURE, "project"), "project")
const text = (dir: FakeDir, name: string) => dir.files.get(name)!.text()
const nataDb = async (root: FakeDir) => JSON.parse(await text(root, ".nata-sort-db.json"))

describe("suite fixture (E5-1)", () => {
  it("lists the media NATA shows: 7 root photos and the Picks sort folder with its 2 files", () => {
    const root = open()
    const photos = [...root.files.keys()].filter(isSupportedImage).sort()
    expect(photos).toEqual(expected.media.root)
    expect(photos).toHaveLength(expected.counts.nata_root_photos)
    expect([...root.dirs.keys()]).toEqual(expected.counts.nata_sort_folders)
    const picks = [...root.dirs.get("Picks")!.files.keys()].map(n => `Picks/${n}`).sort()
    expect(picks).toEqual(expected.media.Picks)
  })

  it("reads the marks per path, keywords included, and keeps the missing entry", async () => {
    const root = open()
    const read = await reconcileOnOpen(asHandle(root), [asHandle(root.dirs.get("Picks")!)])
    expect(read).toEqual({ status: "valid", ambiguous: [] })
    const catalog = (await readCatalog(asHandle(root))).catalog!
    const marks = await loadMarks(asHandle(root))
    const byPath = new Map(Object.values(catalog.files).map(f => [f.path, f]))
    for (const [path, want] of Object.entries<{ keywords: string[] }>(expected.marks)) {
      const { keywords, ...m } = want
      expect(marks.get(path) as unknown, path).toEqual(m)
      expect(byPath.get(path)!.keywords, path).toEqual(keywords)
    }
    for (const path of expected.missing) expect(byPath.get(path)!.missing).toBe(true)
    expect(byPath.get("IMG_0001-edit.jpg")!.source).toMatchObject(expected.source["IMG_0001-edit.jpg"])
  })

  it("has Picks as the NATA folder collection and Portfolio as a plain one; nothing to apply", async () => {
    const root = open()
    const catalog = (await readCatalog(asHandle(root))).catalog!
    const db = await nataDb(root)
    const pathsOf = (name: string) =>
      catalog.collections.find(c => c.name === name)!.fileIds.map(id => catalog.files[id].path)
    for (const [name, paths] of Object.entries<string[]>(expected.collections))
      expect(pathsOf(name).sort()).toEqual([...paths].sort())
    const folders = db.folders.map((f: { id: string; name: string }) => ({ id: f.id, name: f.name }))
    expect(folders.map((f: { name: string }) => f.name)).toEqual(expected.natafolderCollections)
    expect(catalog.collections.find(c => c.name === "Picks")!.id).toBe(folders[0].id)
    const plan = planCollectionSync(catalog, folders, db.collectionSnapshots)
    expect(planSize(plan) + plan.renames.length).toBe(0)
  })

  it("keeps unknown keys and the missing entry after one catalog write", async () => {
    const root = open()
    const dir = root.dirs.get("Picks")!
    const file = await ((await dir.getFileHandle("IMG_0001.jpg")) as FileSystemFileHandle).getFile()
    const before = JSON.parse(await text(root, CATALOG_FILENAME)) as Catalog
    const marks = { rating: 4 as const, colorLabel: null, flag: null }
    expect(await writeMarks(asHandle(root), [{ path: "Picks/IMG_0001.jpg", file, marks }])).toBe("written")
    const after = JSON.parse(await text(root, CATALOG_FILENAME)) as Catalog
    expect(after.revision).toBe(before.revision + 1)
    expect(after.writer.app).toBe("nata-sort")
    const { app, key } = { app: expected.keptUnknownKeys.ext, key: expected.keptUnknownKeys.topLevel }
    expect(after.ext[app]).toEqual(before.ext[app])
    expect((after as unknown as Record<string, unknown>)[key]).toEqual(
      (before as unknown as Record<string, unknown>)[key]
    )
    expect(Object.values(after.files).find(f => f.path === "IMG_0007.jpg")!.missing).toBe(true)
    expect(Object.keys(after.files)).toEqual(Object.keys(before.files))
    expect(root.files.has(".creative-suite.json.bak")).toBe(true)
  })

  it("reads the databases of NATA, RONA and KALA with readProjectDb", async () => {
    const root = open()
    const apps: [DbApp, string][] = [
      ["nata", expected.projectDbs["nata-sort"]],
      ["rona", expected.projectDbs["rona-photo"]],
      ["kala", expected.projectDbs["kala-video"]]
    ]
    for (const [app, file] of apps) {
      const r = readProjectDb(app, await text(root, file))
      expect(r.status, app).toBe("valid")
      expect(r.view!.app).toBe(app)
    }
    // expect.json says rona_photos 9, but .rona-db.json lists 8 images (the exported -edit file is not one): the
    // reader must return what the database holds. Reported to the planner as a design-system inconsistency.
    const raw = (file: string, key: string) =>
      JSON.parse(readFileSync(join(FIXTURE, "project", file), "utf8"))[key].length
    expect(readProjectDb("rona", await text(root, ".rona-db.json")).view!.files).toHaveLength(
      raw(".rona-db.json", "images")
    )
    expect(readProjectDb("kala", await text(root, ".kala-video-db.json")).view!.files).toHaveLength(
      expected.counts.kala_assets
    )
  })
})
