import "@/test/node-env"
import { afterEach, describe, expect, it } from "bun:test"

import { configureCore, resetCore } from "../../../../ports/config"
import { catalogStatus, type Catalog, type CatalogFile, type LabelColor } from "../../catalog"
import { CATALOG_FILENAME, hasValidBackup, readCatalog, recoverCatalog, updateCatalog } from "@/core/project"
import { asHandle, makeDir } from "@/test/catalog-fake-fs"

const text = (dir: ReturnType<typeof makeDir>, name: string) => dir.files.get(name)?.text()
const catalogOf = async (dir: ReturnType<typeof makeDir>) =>
  JSON.parse((await text(dir, CATALOG_FILENAME))!) as Catalog

afterEach(resetCore)

const file = (path: string, colorLabel: LabelColor): CatalogFile => ({
  path,
  size: 1,
  mtime: 1,
  fp: `1:${path}`,
  rating: 0,
  colorLabel,
  flag: null,
  keywords: []
})

describe("catalog service", () => {
  it("creates the catalog, then re-reads, bumps the revision and keeps a .bak", async () => {
    const root = makeDir()
    expect(await updateCatalog(asHandle(root), c => c)).toBe("written")
    expect((await catalogOf(root)).revision).toBe(1)
    expect(root.files.has(".creative-suite.json.bak")).toBe(false)

    const first = await text(root, CATALOG_FILENAME)
    await updateCatalog(asHandle(root), c => ({ ...c, ext: { ...c.ext, mine: 1 } }))
    const next = await catalogOf(root)
    expect(next.revision).toBe(2)
    expect(next.ext).toEqual({ mine: 1 })
    expect(await text(root, ".creative-suite.json.bak")).toBe(first)
    expect(catalogStatus(JSON.stringify(next))).toBe("valid")
  })

  it("writes a new catalog as v2, and rewrites a v1 file as v2 keeping its v1 data", async () => {
    const root = makeDir()
    await updateCatalog(asHandle(root), c => c)
    expect((await catalogOf(root)).schemaVersion).toBe(2)

    const v1 = { ...(await catalogOf(root)), schemaVersion: 1, files: { x: file("a.jpg", "red") } }
    root.files.set(CATALOG_FILENAME, new File([JSON.stringify(v1)], CATALOG_FILENAME))
    await updateCatalog(asHandle(root), c => ({ ...c, files: { ...c.files, y: file("b.jpg", "#14b8a6") } }))
    const out = await catalogOf(root)
    expect(out.schemaVersion).toBe(2)
    expect(Object.values(out.files).map(f => f.colorLabel)).toEqual(["red", "#14b8a6"])
    expect(JSON.parse((await text(root, ".creative-suite.json.bak"))!).schemaVersion).toBe(1)
  })

  it("writes the version of the app that is configured as the writer", async () => {
    configureCore({ appVersion: "9.8.7" })
    const root = makeDir()
    await updateCatalog(asHandle(root), c => c)
    expect((await catalogOf(root)).writer).toEqual({ app: "nata-sort", version: "9.8.7" })
  })

  it("never writes a corrupt or newer catalog", async () => {
    for (const [content, status] of [
      ["{ not json", "corrupt"],
      [JSON.stringify({ app: "creative-suite", schemaVersion: 9 }), "readonly"]
    ] as const) {
      const root = makeDir()
      root.files.set(CATALOG_FILENAME, new File([content], CATALOG_FILENAME))
      expect(await updateCatalog(asHandle(root), c => c)).toBe(status)
      expect(await text(root, CATALOG_FILENAME)).toBe(content)
      expect(root.files.has(".creative-suite.json.bak")).toBe(false)
      expect((await readCatalog(asHandle(root))).status).toBe(status)
    }
  })
})

describe("recoverCatalog", () => {
  const damaged = "{ not json"
  const quarantined = (root: ReturnType<typeof makeDir>) =>
    [...root.files.keys()].filter(n => /^\.creative-suite\.corrupt-.+\.json$/.test(n))

  it("restores a valid backup after copying the damaged file aside", async () => {
    const root = makeDir()
    await updateCatalog(asHandle(root), c => c)
    await updateCatalog(asHandle(root), c => ({ ...c, ext: { keep: 1 } })) // the second write leaves a valid .bak
    const backup = await text(root, ".creative-suite.json.bak")
    root.files.set(CATALOG_FILENAME, new File([damaged], CATALOG_FILENAME))
    expect(await hasValidBackup(asHandle(root))).toBe(true)

    expect(await recoverCatalog(asHandle(root))).toBe("restored")

    expect(await text(root, CATALOG_FILENAME)).toBe(backup)
    const [name] = quarantined(root)
    expect(await text(root, name)).toBe(damaged)
    expect((await readCatalog(asHandle(root))).status).toBe("valid")
  })

  it("starts a new catalog when there is no valid backup, still keeping the damaged file", async () => {
    const root = makeDir()
    root.files.set(CATALOG_FILENAME, new File([damaged], CATALOG_FILENAME))
    root.files.set(".creative-suite.json.bak", new File(["also bad"], ".creative-suite.json.bak"))
    expect(await hasValidBackup(asHandle(root))).toBe(false)

    expect(await recoverCatalog(asHandle(root))).toBe("started")

    expect(root.files.has(CATALOG_FILENAME)).toBe(false)
    expect(await text(root, quarantined(root)[0])).toBe(damaged)
    expect(await updateCatalog(asHandle(root), c => c)).toBe("written") // the next write creates it
  })

  it("leaves a catalog that is not damaged alone", async () => {
    const root = makeDir()
    await updateCatalog(asHandle(root), c => c)
    expect(await recoverCatalog(asHandle(root))).toBe("ok")
    expect(quarantined(root)).toEqual([])
  })
})

describe("catalog service: the backup and read errors", () => {
  it("hasValidBackup is true only for a valid backup", async () => {
    const root = makeDir()
    expect(await hasValidBackup(asHandle(root))).toBe(false) // no backup file
    root.files.set(".creative-suite.json.bak", new File(["{ damaged"], ".creative-suite.json.bak"))
    expect(await hasValidBackup(asHandle(root))).toBe(false)
    await updateCatalog(asHandle(root), c => c)
    await updateCatalog(asHandle(root), c => c) // the second write keeps the first as the backup
    expect(await hasValidBackup(asHandle(root))).toBe(true)
  })

  it("readCatalog passes on an error that is not a missing file", async () => {
    const root = makeDir()
    root.getFileHandle = async () => {
      throw new DOMException("denied", "NotAllowedError")
    }
    await expect(readCatalog(asHandle(root))).rejects.toThrow("denied")
  })
})
