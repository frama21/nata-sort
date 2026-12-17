import "@/test/node-env"
import { describe, expect, it } from "bun:test"

import type { Catalog } from "../../catalog"
import { catalogStatus } from "../../catalog"
import { CATALOG_FILENAME, updateCatalog } from "@/core/project"
import { NO_MARKS } from "../../marks"
import { loadMarks, writeMarks } from "../../marks.service"
import { asHandle, bytes, makeDir } from "@/test/catalog-fake-fs"

describe("marks on disk", () => {
  const catalogOf = async (dir: ReturnType<typeof makeDir>) =>
    JSON.parse(await dir.files.get(CATALOG_FILENAME)!.text()) as Catalog

  it("creates a valid catalog when missing, lazily, and reads it back", async () => {
    const root = makeDir()
    const file = bytes(2000, 1, "a.jpg")
    expect(await writeMarks(asHandle(root), [{ path: "a.jpg", file, marks: { ...NO_MARKS, rating: 3 } }])).toBe(
      "written"
    )
    const text = await root.files.get(CATALOG_FILENAME)!.text()
    expect(catalogStatus(text)).toBe("valid")
    const c = JSON.parse(text) as Catalog
    expect(Object.values(c.files)).toHaveLength(1)
    expect(Object.values(c.files)[0]).toMatchObject({ path: "a.jpg", rating: 3, colorLabel: null, flag: null })
    expect((await loadMarks(asHandle(root))).get("a.jpg")).toEqual({ ...NO_MARKS, rating: 3 })

    // The same file again updates its entry instead of adding one.
    await writeMarks(asHandle(root), [
      { path: "a.jpg", file, marks: { rating: 3, colorLabel: "green", flag: "pick" } }
    ])
    expect(Object.keys((await catalogOf(root)).files)).toHaveLength(1)
  })

  it("keeps a change another app wrote meanwhile (merge with the disk)", async () => {
    const root = makeDir()
    const file = bytes(2000, 1, "a.jpg")
    await writeMarks(asHandle(root), [{ path: "a.jpg", file, marks: { ...NO_MARKS, rating: 1 } }])
    const [id] = Object.keys((await catalogOf(root)).files)
    // Another app adds a keyword and a file between our read and write.
    await updateCatalog(asHandle(root), c => {
      c.files[id].keywords = ["wedding"]
      return c
    })
    await writeMarks(asHandle(root), [{ path: "a.jpg", file, marks: { ...NO_MARKS, rating: 5 } }])
    expect((await catalogOf(root)).files[id]).toMatchObject({ rating: 5, keywords: ["wedding"] })
  })

  it("never writes a damaged catalog", async () => {
    const root = makeDir()
    root.files.set(CATALOG_FILENAME, new File(["{ nope"], CATALOG_FILENAME))
    const file = bytes(10, 1, "a.jpg")
    expect(await writeMarks(asHandle(root), [{ path: "a.jpg", file, marks: { ...NO_MARKS, rating: 2 } }])).toBe(
      "corrupt"
    )
    expect(await root.files.get(CATALOG_FILENAME)!.text()).toBe("{ nope")
  })

  it("keeps a root file and a same-named file in a folder apart, even with the same content", async () => {
    const root = makeDir()
    const file = bytes(2000, 1, "a.jpg")
    await writeMarks(asHandle(root), [
      { path: "a.jpg", file, marks: { ...NO_MARKS, rating: 2 } },
      { path: "Keep/a.jpg", file, marks: { ...NO_MARKS, flag: "reject" } }
    ])
    const marks = await loadMarks(asHandle(root))
    expect(marks.get("a.jpg")).toEqual({ ...NO_MARKS, rating: 2 })
    expect(marks.get("Keep/a.jpg")).toEqual({ ...NO_MARKS, flag: "reject" })
    // Changing one leaves the other alone.
    await writeMarks(asHandle(root), [{ path: "Keep/a.jpg", file, marks: { ...NO_MARKS, rating: 5 } }])
    expect((await loadMarks(asHandle(root))).get("a.jpg")).toEqual({ ...NO_MARKS, rating: 2 })
  })
})
