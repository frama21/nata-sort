import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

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
