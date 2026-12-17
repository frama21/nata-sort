import "../../src/test/node-env.ts"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"

import { mockModule } from "../../src/test/mock-module.ts"
import { resetModules } from "../../src/test/modules.ts"
import type { Catalog } from "../../src/core/project/catalog/catalog.ts"

let dir: string
const DB = (sortedPhotos: Record<string, string>) =>
  JSON.stringify({
    version: "2.0",
    folders: [{ id: "f1", name: "Keep", shortcut: "1", color: "red", createdAt: 1 }],
    sortedPhotos,
    moveMode: "copy",
    currentIndex: 0,
    operations: [],
    stats: {},
    timestamp: 1
  })

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "nata-mcp-extra-"))
  await writeFile(join(dir, "a.jpg"), "image a")
})
afterEach(async () => {
  delete (globalThis as Record<string, unknown>).__MCP_VERSION__
  await rm(dir, { recursive: true, force: true })
})

describe("readProject with an unreadable database", () => {
  it("falls back to Copy mode", async () => {
    await writeFile(join(dir, ".nata-sort-db.json"), "{ not json")
    const { readProject } = await import("../disk.ts")
    const project = await readProject(dir)
    expect(project.moveMode).toBe("copy")
    expect(project.photos.map(p => p.name)).toEqual(["a.jpg"])
  })
})

describe("setMarksOnDisk edge cases", () => {
  it("is NOT_FOUND for a photo the database lists but the disk lacks", async () => {
    await writeFile(join(dir, ".nata-sort-db.json"), DB({ "gone.jpg": "f1" }))
    const { setMarksOnDisk } = await import("../disk.ts")
    await expect(setMarksOnDisk(dir, ["gone.jpg"], { rating: 3 })).rejects.toMatchObject({
      code: "NOT_FOUND",
      message: 'The file "Keep/gone.jpg" is not on disk'
    })
  })

  it("writes nothing when the result would not be a valid catalog", async () => {
    const { setMarksOnDisk } = await import("../disk.ts")
    await expect(setMarksOnDisk(dir, ["a.jpg"], { rating: 99 as never })).rejects.toMatchObject({
      code: "FAILED",
      message: "The catalog would not be valid: nothing written"
    })
    await expect(readFile(join(dir, ".creative-suite.json"))).rejects.toBeTruthy()
  })
})

describe("the version in a bundled server", () => {
  it("is the one the build baked in, not package.json's", async () => {
    ;(globalThis as Record<string, unknown>).__MCP_VERSION__ = "7.7.7"
    resetModules()
    const { setMarksOnDisk } = await import("../disk.ts")
    await setMarksOnDisk(dir, ["a.jpg"], { rating: 1 })
    const catalog = JSON.parse(await readFile(join(dir, ".creative-suite.json"), "utf8")) as Catalog
    expect(catalog.writer).toEqual({ app: "nata-sort", version: "7.7.7" })
  })
})

describe("a catalog damaged mid-write", () => {
  it("stops when another writer damages the catalog while the fingerprint is taken", async () => {
    resetModules()
    await mockModule(
      "../../src/core/project/catalog/fingerprint.ts",
      (real: { fingerprint: (b: Blob) => Promise<string> }) => ({
        fingerprint: async (blob: Blob) => {
          await writeFile(join(dir, ".creative-suite.json"), "{ damaged by someone else")
          return real.fingerprint(blob)
        }
      })
    )
    const { setMarksOnDisk } = await import("../disk.ts")
    await expect(setMarksOnDisk(dir, ["a.jpg"], { rating: 3 })).rejects.toMatchObject({
      code: "FAILED",
      message: "The shared catalog changed while writing: try again"
    })
    expect(await readFile(join(dir, ".creative-suite.json"), "utf8")).toBe("{ damaged by someone else")
  })
})
