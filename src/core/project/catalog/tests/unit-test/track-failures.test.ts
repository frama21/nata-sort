import "@/test/node-env"
import { beforeEach, describe, expect, it, vi } from "bun:test"

import type { Catalog, CatalogFile } from "../../catalog"
import { readCatalog, updateCatalog } from "@/core/project"
import { fingerprint } from "../../fingerprint"
import { reconcileOnOpen, resolveAmbiguity, trackMoves } from "../../track"
import { asHandle, bytes, makeDir, type FakeDir } from "@/test/catalog-fake-fs"

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {})
})

const catalogOf = async (root: FakeDir) => (await readCatalog(asHandle(root))).catalog as Catalog
const entry = (path: string, fp: string, over: Partial<CatalogFile> = {}): CatalogFile => ({
  path,
  size: 1000,
  mtime: 0,
  fp,
  rating: 0,
  colorLabel: null,
  flag: null,
  keywords: [],
  ...over
})

describe("reconcileOnOpen", () => {
  it("ignores a candidate file that cannot be read", async () => {
    const root = makeDir("proj")
    const sort = makeDir("Keep")
    root.dirs.set("Keep", sort)
    const moved = bytes(1000, 4, "moved.jpg")
    sort.files.set("moved.jpg", moved)
    const values = sort.values
    sort.values = async function* () {
      yield { kind: "file", name: "locked.jpg", getFile: () => Promise.reject(new Error("locked")) }
      yield* values()
    }
    await updateCatalog(asHandle(root), c => {
      c.files.lost = entry("old.jpg", "placeholder")
      return c
    })
    const fp = await fingerprint(moved)
    await updateCatalog(asHandle(root), c => {
      c.files.lost.fp = fp
      return c
    })
    const res = await reconcileOnOpen(asHandle(root), [asHandle(sort)])
    expect(res).toEqual({ status: "valid", ambiguous: [] })
    expect((await catalogOf(root)).files.lost.path).toBe("Keep/moved.jpg")
  })
})

describe("resolveAmbiguity", () => {
  it("marks the entry missing when none of the candidates is it", async () => {
    const root = makeDir("proj")
    await updateCatalog(asHandle(root), c => {
      c.files.x = entry("x.jpg", "fp")
      return c
    })
    expect(await resolveAmbiguity(asHandle(root), "x", null)).toBe("written")
    expect((await catalogOf(root)).files.x.missing).toBe(true)
  })

  it("points the entry at the chosen file and clears missing", async () => {
    const root = makeDir("proj")
    await updateCatalog(asHandle(root), c => {
      c.files.x = entry("x.jpg", "fp", { missing: true })
      return c
    })
    await resolveAmbiguity(asHandle(root), "x", "Keep/x.jpg")
    expect((await catalogOf(root)).files.x).toMatchObject({ path: "Keep/x.jpg" })
    expect((await catalogOf(root)).files.x.missing).toBeUndefined()
  })

  it("leaves the catalog alone for an entry that no longer exists", async () => {
    const root = makeDir("proj")
    await updateCatalog(asHandle(root), c => c)
    const before = await catalogOf(root)
    await resolveAmbiguity(asHandle(root), "gone", "a.jpg")
    expect((await catalogOf(root)).files).toEqual(before.files)
  })
})

describe("trackMoves", () => {
  it("never throws: a file that cannot be fingerprinted gives `failed`", async () => {
    const unreadable = {
      size: 10,
      lastModified: 0,
      slice: () => {
        throw new Error("gone")
      }
    } as unknown as File
    expect(await trackMoves(asHandle(makeDir()), [{ from: "a.jpg", to: "Keep/a.jpg", file: unreadable }])).toBe(
      "failed"
    )
    expect(console.warn).toHaveBeenCalledWith("[Catalog] could not update the catalog:", expect.any(Error))
  })
})
