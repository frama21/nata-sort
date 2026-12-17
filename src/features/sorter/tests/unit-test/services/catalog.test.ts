import "@/test/node-env"
import { describe, expect, it } from "bun:test"

import { catalogStatus, type Catalog } from "@/shared/lib/catalog"
import {
  CATALOG_FILENAME,
  hasValidBackup,
  readCatalog,
  recoverCatalog,
  updateCatalog
} from "../../../services/catalog.service"
import { reconcileOnOpen, resolveAmbiguity, trackMoves } from "../../../utils/catalog-track.utils"
import { asHandle, bytes, makeDir } from "../utils/fake-fs"

const text = (dir: ReturnType<typeof makeDir>, name: string) => dir.files.get(name)?.text()
const catalogOf = async (dir: ReturnType<typeof makeDir>) =>
  JSON.parse((await text(dir, CATALOG_FILENAME))!) as Catalog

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

describe("catalog follows moved files", () => {
  it("a cut creates the entry, its undo moves the same entry back, and metadata stays", async () => {
    const root = makeDir()
    const photo = bytes(2000, 1, "a.jpg")
    await trackMoves(asHandle(root), [{ from: "a.jpg", to: "Keep/a.jpg", file: photo }])
    let c = await catalogOf(root)
    const [id] = Object.keys(c.files)
    expect(c.files[id]).toMatchObject({ path: "Keep/a.jpg", size: 2000, rating: 0 })

    // Another app rates the file meanwhile.
    await updateCatalog(asHandle(root), cat => {
      cat.files[id].rating = 4
      return cat
    })
    await trackMoves(asHandle(root), [{ from: "Keep/a.jpg", to: "a.jpg", file: photo }])
    c = await catalogOf(root)
    expect(Object.keys(c.files)).toEqual([id])
    expect(c.files[id]).toMatchObject({ path: "a.jpg", rating: 4 })
  })

  it("does not throw or write when the catalog is read-only", async () => {
    const root = makeDir()
    const content = JSON.stringify({ app: "creative-suite", schemaVersion: 9 })
    root.files.set(CATALOG_FILENAME, new File([content], CATALOG_FILENAME))
    const r = await trackMoves(asHandle(root), [{ from: "a.jpg", to: "K/a.jpg", file: bytes(10, 1) }])
    expect(r).toBe("readonly")
    expect(await text(root, CATALOG_FILENAME)).toBe(content)
  })
})

describe("reconcileOnOpen", () => {
  const setup = async () => {
    const root = makeDir()
    const keep = makeDir("Keep")
    root.dirs.set("Keep", keep)
    const photo = bytes(3000, 5, "a.jpg")
    await trackMoves(asHandle(root), [{ from: "a.jpg", to: "Keep/a.jpg", file: photo }])
    return { root, keep, photo }
  }

  it("keeps an entry whose path exists and does not rewrite the file", async () => {
    const { root, keep, photo } = await setup()
    keep.files.set("a.jpg", photo)
    const before = await text(root, CATALOG_FILENAME)
    const r = await reconcileOnOpen(asHandle(root), [asHandle(keep)])
    expect(r.ambiguous).toEqual([])
    expect(await text(root, CATALOG_FILENAME)).toBe(before)
  })

  it("finds a file renamed outside NATA by its fingerprint", async () => {
    const { root, keep, photo } = await setup()
    keep.files.set("renamed.jpg", photo)
    await reconcileOnOpen(asHandle(root), [asHandle(keep)])
    expect(Object.values((await catalogOf(root)).files)[0].path).toBe("Keep/renamed.jpg")
  })

  it("marks a file that is gone as missing and keeps its metadata", async () => {
    const { root, keep } = await setup()
    await updateCatalog(asHandle(root), c => {
      Object.values(c.files)[0].rating = 3
      return c
    })
    await reconcileOnOpen(asHandle(root), [asHandle(keep)])
    expect(Object.values((await catalogOf(root)).files)[0]).toMatchObject({ missing: true, rating: 3 })
  })

  it("clears the missing mark when the file is back", async () => {
    const { root, keep, photo } = await setup()
    await reconcileOnOpen(asHandle(root), [asHandle(keep)])
    keep.files.set("a.jpg", photo)
    await reconcileOnOpen(asHandle(root), [asHandle(keep)])
    expect(Object.values((await catalogOf(root)).files)[0].missing).toBeUndefined()
  })

  it("asks instead of guessing when two files share the fingerprint, and applies the answer", async () => {
    const { root, keep, photo } = await setup()
    keep.files.set("x.jpg", photo)
    root.files.set("y.jpg", photo)
    const r = await reconcileOnOpen(asHandle(root), [asHandle(keep)])
    expect(r.ambiguous).toHaveLength(1)
    expect(r.ambiguous[0].candidates.map(c => c.path).sort()).toEqual(["Keep/x.jpg", "y.jpg"])
    expect(Object.values((await catalogOf(root)).files)[0].path).toBe("Keep/a.jpg") // untouched

    await resolveAmbiguity(asHandle(root), r.ambiguous[0].id, "y.jpg")
    expect(Object.values((await catalogOf(root)).files)[0].path).toBe("y.jpg")
  })

  it("does nothing for a project without a catalog", async () => {
    const root = makeDir()
    expect(await reconcileOnOpen(asHandle(root), [])).toEqual({ status: "none", ambiguous: [] })
    expect(root.files.has(CATALOG_FILENAME)).toBe(false)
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
