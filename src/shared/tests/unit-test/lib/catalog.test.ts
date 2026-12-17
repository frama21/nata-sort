import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "bun:test"

import { catalogStatus, mergeCatalog, type Catalog, type CatalogStatus } from "@/shared/lib/catalog"

// The contract is the design system's fixture set, read in place (never copied) so it cannot drift.
const DIR = join(process.cwd(), "design-system/lib/catalog-fixtures")
const read = (file: string) => readFileSync(join(DIR, file), "utf8")

interface Case {
  file: string
  expect: CatalogStatus | "merge"
  why: string
}
const cases = JSON.parse(read("cases.json")) as Case[]

describe("catalog contract (design-system fixtures)", () => {
  it("has fixtures", () => expect(cases.length).toBeGreaterThan(0))

  for (const c of cases) {
    it(`${c.file}: ${c.why}`, () => {
      if (c.expect === "merge") {
        const { base, mine, disk, expected } = JSON.parse(read(c.file)) as Record<
          "base" | "mine" | "disk" | "expected",
          Catalog
        >
        expect(mergeCatalog(base, mine, disk)).toEqual(expected)
      } else {
        expect(catalogStatus(read(c.file))).toBe(c.expect)
      }
    })
  }
})

describe("catalog file source (E3-5)", () => {
  const src = JSON.parse(read("valid-source.json")) as Catalog
  const id = Object.keys(src.files).find(k => src.files[k].source)!

  it("the fixture has a source, and a source without fp is corrupt", () => {
    expect(src.files[id].source).toBeDefined()
    expect(catalogStatus(read("corrupt-source.json"))).toBe("corrupt")
  })

  it("a merge keeps the source from disk when I did not touch it, and my change wins when I did", () => {
    const base = structuredClone(src)
    const disk = structuredClone(src)
    const mine = structuredClone(src)
    mine.files[id].rating = 1
    expect(mergeCatalog(base, mine, disk).files[id].source).toEqual(src.files[id].source)
    mine.files[id].source = { path: "x.jpg", fp: "1:a:b:c", app: "rona-photo" }
    expect(mergeCatalog(base, mine, disk).files[id].source?.path).toBe("x.jpg")
  })
})

describe("catalog merge of files that one side lacks", () => {
  const src = JSON.parse(read("valid-source.json")) as Catalog
  const id = Object.keys(src.files)[0]

  it("keeps a file I added, and one another app removed from disk while I changed it", () => {
    const base = structuredClone(src)
    const disk = structuredClone(src)
    const mine = structuredClone(src)
    delete base.files[id]
    expect(mergeCatalog(base, mine, disk).files[id]).toEqual(src.files[id])

    const gone = structuredClone(src)
    delete gone.files[id]
    expect(mergeCatalog(structuredClone(src), mine, gone).files[id]).toEqual(src.files[id])
  })
})
