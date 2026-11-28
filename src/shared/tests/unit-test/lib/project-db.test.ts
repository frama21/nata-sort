// @vitest-environment node
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

import { PROJECT_DB_FILES, readProjectDb, type DbApp, type ProjectDbView } from "@/shared/lib/project-db"

// The contract is the design system's fixtures: every case must give the same status and view.
const DIR = join(process.cwd(), "design-system/lib/project-db-fixtures")
const cases = JSON.parse(readFileSync(join(DIR, "cases.json"), "utf8")) as {
  file: string
  app: DbApp
  expect: "valid" | "readonly" | "corrupt"
  view?: ProjectDbView
}[]

describe("project DB reader (design-system fixtures)", () => {
  it("has fixtures", () => expect(cases.length).toBeGreaterThan(0))

  it.each(cases.map(c => [c.file, c] as const))("%s", (_name, c) => {
    const result = readProjectDb(c.app, readFileSync(join(DIR, c.file), "utf8"))
    expect(result.status).toBe(c.expect)
    expect(result.view).toEqual(c.view)
  })

  it("knows where each app keeps its database, and never throws on junk", () => {
    expect(PROJECT_DB_FILES.rona).toEqual([".rona-db.json"])
    expect(PROJECT_DB_FILES.kala).toEqual([".kala-video-db.json"])
    expect(PROJECT_DB_FILES.nata[0]).toBe(".nata-sort-db.json")
    for (const junk of ["", "null", "[]", "42", '"x"', "{"])
      expect(readProjectDb("kala", junk).status).toBe("corrupt")
  })
})
