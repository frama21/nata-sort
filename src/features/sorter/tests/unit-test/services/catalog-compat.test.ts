// Version compatibility (design-system/foundations/Katalog.mdx, "Kompatibilitas versi (E2-9)"): keys NATA does not
// know survive its rewrites, and a catalog of a newer schema is never written, nor is its .bak.
import "@/test/node-env"
import { describe, expect, it } from "bun:test"

import type { Catalog } from "@/core/project"
import { CATALOG_FILENAME, updateCatalog } from "../../../services/catalog.service"
import { NO_MARKS } from "@/core/project"
import { writeMarks } from "../../../utils/catalog-marks.utils"
import { syncFolderCollections } from "../../../utils/catalog-collections.utils"
import { trackMoves } from "../../../utils/catalog-track.utils"
import type { SortFolder } from "../../../types/sorter.types"
import { asHandle, bytes, makeDir } from "../utils/fake-fs"

const FUTURE = { topLevel: { a: 1 }, ext: { other: true } }

/** A catalog with an unknown key at the top, on the file entry and on the collection. */
const seeded = () => {
  const root = makeDir()
  const good = makeDir("Good")
  root.dirs.set("Good", good)
  root.files.set("a.jpg", bytes(1000, 1, "a.jpg"))
  const catalog = {
    app: "creative-suite",
    schemaVersion: 1,
    revision: 3,
    updatedAt: "2026-01-01T00:00:00.000Z",
    writer: { app: "rona-photo", version: "9.9.9" },
    files: {
      "id-a": {
        path: "a.jpg",
        size: 1000,
        mtime: 1,
        fp: "fp-a",
        rating: 0,
        colorLabel: null,
        flag: null,
        keywords: [],
        faces: [{ x: 1 }]
      }
    },
    collections: [
      { id: "c1", name: "Mine", fileIds: ["id-a"], createdAt: "2026-01-01T00:00:00.000Z", cover: "id-a" }
    ],
    ext: FUTURE.ext,
    futureKey: FUTURE.topLevel
  }
  root.files.set(CATALOG_FILENAME, new File([JSON.stringify(catalog)], CATALOG_FILENAME))
  return { root, good }
}
const read = async (root: ReturnType<typeof makeDir>) =>
  JSON.parse(await root.files.get(CATALOG_FILENAME)!.text()) as Record<string, unknown> & Catalog

describe("unknown keys survive NATA rewrites", () => {
  it("when it writes marks", async () => {
    const { root } = seeded()
    await writeMarks(asHandle(root), [
      { path: "a.jpg", file: root.files.get("a.jpg")!, marks: { ...NO_MARKS, rating: 4 } }
    ])
    const c = await read(root)
    expect(c.files["id-a"]).toMatchObject({ rating: 4, faces: [{ x: 1 }] })
    expect(c.futureKey).toEqual(FUTURE.topLevel)
    expect(c.ext).toEqual(FUTURE.ext)
    expect(c.collections[0]).toMatchObject({ cover: "id-a" })
  })

  it("when it moves a file", async () => {
    const { root } = seeded()
    await trackMoves(asHandle(root), [{ from: "a.jpg", to: "Good/a.jpg", file: root.files.get("a.jpg")! }])
    const c = await read(root)
    expect(c.files["id-a"]).toMatchObject({ path: "Good/a.jpg", faces: [{ x: 1 }] })
    expect(c.futureKey).toEqual(FUTURE.topLevel)
    expect(c.collections[0]).toMatchObject({ cover: "id-a" })
  })

  it("when it writes folder collections (its own and another app's)", async () => {
    const { root, good } = seeded()
    good.files.set("b.jpg", bytes(1000, 2, "b.jpg"))
    const folder: SortFolder = {
      id: "c1", // the existing collection is this folder's: renamed and given its files
      name: "Good",
      shortcut: null,
      color: "",
      createdAt: 0,
      dirHandle: asHandle(good)
    }
    await syncFolderCollections(asHandle(root), [{ id: folder.id, name: folder.name, dirHandle: asHandle(good) }])
    const c = await read(root)
    expect(c.collections[0]).toMatchObject({ id: "c1", name: "Good", cover: "id-a" })
    expect(c.files["id-a"]).toMatchObject({ faces: [{ x: 1 }] })
    expect(c.futureKey).toEqual(FUTURE.topLevel)
    expect(c.ext).toEqual(FUTURE.ext)
  })
})

describe("a newer schema", () => {
  it("is never written, and its .bak is never written either", async () => {
    const root = makeDir()
    const newer = JSON.stringify({ app: "creative-suite", schemaVersion: 2, revision: 7, files: {} })
    root.files.set(CATALOG_FILENAME, new File([newer], CATALOG_FILENAME))
    root.files.set(".creative-suite.json.bak", new File(["older backup"], ".creative-suite.json.bak"))

    expect(await updateCatalog(asHandle(root), c => c)).toBe("readonly")
    expect(await writeMarks(asHandle(root), [{ path: "a.jpg", file: bytes(10, 1), marks: NO_MARKS }])).toBe(
      "readonly"
    )

    expect(await root.files.get(CATALOG_FILENAME)!.text()).toBe(newer)
    expect(await root.files.get(".creative-suite.json.bak")!.text()).toBe("older backup")
  })
})
