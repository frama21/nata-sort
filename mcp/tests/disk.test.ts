import "../../src/test/node-env.ts"
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"

import { catalogStatus, type Catalog } from "../../src/core/project/catalog/catalog.ts"
import {
  AUDIT_LOG_FILENAME as LOG_FILE,
  AUDIT_LOG_MAX_LINES as LOG_MAX_LINES
} from "../../src/core/project/audit.ts"
import { appendAudit, readProject, setMarksOnDisk, validPhotoName } from "../disk.ts"

let dir: string
const DB = {
  version: "2.0",
  folders: [{ id: "f1", name: "Keep", shortcut: "1", color: "red", createdAt: 1 }],
  sortedPhotos: { "a.jpg": "f1", "cut.jpg": "f1" },
  moveMode: "cut",
  currentIndex: 0,
  operations: [],
  stats: {},
  timestamp: 1
}
const catalogOf = async () => JSON.parse(await readFile(join(dir, ".creative-suite.json"), "utf8")) as Catalog

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "nata-mcp-"))
  for (const n of ["a.jpg", "b.jpg", "c.png"]) await writeFile(join(dir, n), `image ${n}`)
  await writeFile(join(dir, "notes.txt"), "not a photo")
  await mkdir(join(dir, "Keep"))
  await writeFile(join(dir, "Keep", "cut.jpg"), "moved by a cut")
  await writeFile(join(dir, ".nata-sort-db.json"), JSON.stringify(DB))
})
afterEach(() => rm(dir, { recursive: true, force: true }))

describe("readProject", () => {
  it("lists folders, photos (also cut ones) and the mode", async () => {
    const p = await readProject(dir)
    expect(p.moveMode).toBe("cut")
    expect(p.folders).toEqual([{ id: "f1", name: "Keep", photos: 2 }])
    expect(p.photos.map(x => [x.name, x.folder])).toEqual([
      ["a.jpg", "Keep"],
      ["b.jpg", null],
      ["c.png", null],
      ["cut.jpg", "Keep"]
    ])
  })
  it("is NOT_FOUND for a missing folder and for a folder that is no project", async () => {
    await expect(readProject(join(dir, "nope"))).rejects.toMatchObject({ code: "NOT_FOUND" })
    const empty = await mkdtemp(join(tmpdir(), "nata-mcp-empty-"))
    await expect(readProject(empty)).rejects.toMatchObject({ code: "NOT_FOUND" })
    await rm(empty, { recursive: true })
  })
  it("reads without writing anything", async () => {
    const before = (await readdir(dir)).sort()
    await readProject(dir)
    expect((await readdir(dir)).sort()).toEqual(before)
  })
})

describe("setMarksOnDisk", () => {
  it("creates a valid catalog written as nata-sort, and a later write keeps a backup and bumps the revision", async () => {
    expect(await setMarksOnDisk(dir, ["a.jpg", "b.jpg"], { rating: 4, flag: "pick" })).toBe(2)
    const first = await catalogOf()
    expect(catalogStatus(JSON.stringify(first))).toBe("valid")
    expect(first.writer.app).toBe("nata-sort")
    expect(first.revision).toBe(1)
    expect(
      Object.values(first.files)
        .map(f => [f.path, f.rating, f.flag, f.fp.split(":")[0]])
        .sort()
    ).toEqual(
      [
        ["a.jpg", 4, "pick", "11"],
        ["b.jpg", 4, "pick", "11"]
      ].sort() as never
    )

    await setMarksOnDisk(dir, ["a.jpg"], { colorLabel: "red", rating: 0 })
    const second = await catalogOf()
    expect(second.revision).toBe(2)
    const a = Object.values(second.files).find(f => f.path === "a.jpg")!
    expect([a.rating, a.colorLabel, a.flag]).toEqual([0, "red", "pick"])
    expect((JSON.parse(await readFile(join(dir, ".creative-suite.json.bak"), "utf8")) as Catalog).revision).toBe(1)
    expect((await readdir(dir)).filter(n => n.endsWith(".tmp"))).toEqual([])
  })
  it("uses the sort folder's path for a cut photo", async () => {
    await setMarksOnDisk(dir, ["cut.jpg"], { flag: "reject" })
    expect(Object.values((await catalogOf()).files).map(f => f.path)).toEqual(["Keep/cut.jpg"])
  })
  it("keeps what another app wrote (unknown keys, other files)", async () => {
    await setMarksOnDisk(dir, ["a.jpg"], { rating: 1 })
    const c = await catalogOf()
    c.ext = { rona: { keep: true } }
    c.writer = { app: "rona-photo", version: "9" }
    await writeFile(join(dir, ".creative-suite.json"), JSON.stringify(c))
    await setMarksOnDisk(dir, ["b.jpg"], { rating: 2 })
    const after = await catalogOf()
    expect(after.ext).toEqual({ rona: { keep: true } })
    expect(
      Object.values(after.files)
        .map(f => f.path)
        .sort()
    ).toEqual(["a.jpg", "b.jpg"])
  })
  it("never writes a read-only or damaged catalog", async () => {
    await writeFile(join(dir, ".creative-suite.json"), "{ damaged")
    await expect(setMarksOnDisk(dir, ["a.jpg"], { rating: 3 })).rejects.toMatchObject({ code: "FAILED" })
    expect(await readFile(join(dir, ".creative-suite.json"), "utf8")).toBe("{ damaged")
    await writeFile(
      join(dir, ".creative-suite.json"),
      JSON.stringify({ app: "creative-suite", schemaVersion: 99 })
    )
    await expect(setMarksOnDisk(dir, ["a.jpg"], { rating: 3 })).rejects.toMatchObject({ code: "FAILED" })
  })
  it("rejects unknown photos and path-like names, and writes nothing", async () => {
    await expect(setMarksOnDisk(dir, ["nope.jpg"], { rating: 3 })).rejects.toMatchObject({ code: "NOT_FOUND" })
    await expect(setMarksOnDisk(dir, ["../a.jpg"], { rating: 3 })).rejects.toMatchObject({ code: "INVALID" })
    expect((await readdir(dir)).includes(".creative-suite.json")).toBe(false)
  })
  it("marks a photo that a cut moved into its sort folder, and one that is gone but has an entry", async () => {
    await setMarksOnDisk(dir, ["cut.jpg"], { rating: 2 })
    await setMarksOnDisk(dir, ["cut.jpg"], { flag: "pick" }) // a partial patch keeps the rating
    const cut = Object.values((await catalogOf()).files)[0]
    expect([cut.path, cut.rating, cut.flag, cut.fp.split(":")[0]]).toEqual(["Keep/cut.jpg", 2, "pick", "14"])
    await rm(join(dir, "Keep", "cut.jpg"))
    expect(await setMarksOnDisk(dir, ["cut.jpg"], { colorLabel: "blue" })).toBe(1)
    const after = Object.values((await catalogOf()).files)
    expect(after).toHaveLength(1)
    expect([after[0].rating, after[0].flag, after[0].colorLabel, after[0].fp]).toEqual([2, "pick", "blue", cut.fp])
  })
  it("says so when the catalog cannot be written", async () => {
    await setMarksOnDisk(dir, ["a.jpg"], { rating: 1 })
    await mkdir(join(dir, ".creative-suite.json.bak")) // a folder where the backup goes
    await expect(setMarksOnDisk(dir, ["a.jpg"], { rating: 2 })).rejects.toMatchObject({
      code: "FAILED",
      message: "The shared catalog could not be written"
    })
  })
  it("serializes quick writes", async () => {
    await Promise.all(["a.jpg", "b.jpg", "c.png"].map(n => setMarksOnDisk(dir, [n], { rating: 5 })))
    const c = await catalogOf()
    expect(Object.keys(c.files)).toHaveLength(3)
    expect(c.revision).toBe(3)
  })
})

describe("validPhotoName", () => {
  it.each(["", ".", "..", "a/b", "a\\b", "a\u0000b"])("refuses %j", n => expect(() => validPhotoName(n)).toThrow())
  it("accepts a bare name", () => expect(validPhotoName("IMG 1.CR3")).toBe("IMG 1.CR3"))
})

describe("appendAudit", () => {
  it("appends one JSON line per call and keeps the last 1,000", async () => {
    for (let i = 0; i < LOG_MAX_LINES + 5; i++)
      await appendAudit(dir, { tool: "set_marks", params: { i }, ok: true, summary: `n${i}` })
    const lines = (await readFile(join(dir, LOG_FILE), "utf8")).trim().split("\n")
    expect(lines).toHaveLength(LOG_MAX_LINES)
    const last = JSON.parse(lines.at(-1)!) as { tool: string; ok: boolean; at: string; summary: string }
    expect(last).toMatchObject({ tool: "set_marks", ok: true, summary: `n${LOG_MAX_LINES + 4}` })
    expect(Number.isNaN(Date.parse(last.at))).toBe(false)
    expect(JSON.parse(lines[0]).summary).toBe("n5")
  })
})
