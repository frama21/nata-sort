import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { afterAll, describe, expect, it } from "bun:test"
import { checkStructure } from "./check-structure"

// Each rule is proved on a small tree: a right one that passes, and one violation per rule that fails.
const root = mkdtempSync(join(tmpdir(), "nata-structure-"))
afterAll(() => rmSync(root, { recursive: true, force: true }))

const put = (path: string, text = "export const x = 1\n") => {
  const file = join(root, "src", "core", path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
}
const problems = () => checkStructure(root, ["core"])

describe("check-structure", () => {
  it("accepts a module with kind folders, barrels, direct sibling imports and a test pyramid", () => {
    put("a/constants/size.constants.ts", "export const SIZE = 1\n")
    put("a/constants/index.ts", 'export { SIZE } from "./size.constants.ts"\n')
    put(
      "a/helpers/double.helpers.ts",
      'import { SIZE } from "../constants/index.ts"\nexport const double = () => SIZE * 2\n'
    )
    put("a/helpers/index.ts", 'export { double } from "./double.helpers.ts"\n')
    put(
      "a/services/run.service.ts",
      'import { double } from "../helpers/index.ts"\nexport const run = () => double()\n'
    )
    put("a/services/index.ts", 'export { run } from "./run.service.ts"\n')
    put("a/index.ts", '// The door.\nexport { run } from "./services/index.ts"\n')
    put("a/tests/unit-test/helpers/double.helpers.test.ts", "export {}\n")
    put("a/tests/integration-test/flow.test.ts", "export {}\n")
    put("a/tests/mocks/fake.ts", "export {}\n")
    expect(problems()).toEqual([])
  })

  it("rejects a loose file in a module root, a wrong suffix, and a suffixed file in the wrong folder", () => {
    put("b/loose.ts")
    put("b/helpers/wrong.ts")
    put("b/services/x.helpers.ts")
    put("b/index.ts", "export {}\n")
    put("b/helpers/index.ts", "export {}\n")
    put("b/services/index.ts", "export {}\n")
    const out = problems().join("\n")
    expect(out).toContain("b/loose.ts: only index.ts sits outside a kind folder")
    expect(out).toContain("b/helpers/wrong.ts: files in helpers/ are named <topic>.helpers.ts")
    expect(out).toContain("b/services/x.helpers.ts")
    expect(out).toContain("*.helpers.ts lives in helpers/")
  })

  it("rejects a folder without a barrel, `export *` and a barrel that holds code", () => {
    put("c/helpers/a.helpers.ts")
    put("c/index.ts", 'export * from "./helpers/index.ts"\n')
    put("d/helpers/index.ts", "export const x = 1\n")
    put("d/index.ts", "export {}\n")
    const out = problems().join("\n")
    expect(out).toContain("c/helpers: every folder has an index.ts barrel")
    expect(out).toContain("c/index.ts: `export *` is forbidden")
    expect(out).toContain("d/helpers/index.ts: a barrel only re-exports names")
  })

  it("rejects deep imports, an import through the own barrel, and an upward layer import", () => {
    put("e/helpers/a.helpers.ts", "export const a = 1\n")
    put("e/helpers/index.ts", 'export { a } from "./a.helpers.ts"\n')
    put("e/services/s.service.ts", 'import { a } from "../helpers/a.helpers.ts"\nexport const s = a\n')
    put("e/services/t.service.ts", 'import { s } from "./index.ts"\nexport const t = s\n')
    put("e/services/index.ts", 'export { s } from "./s.service.ts"\n')
    put("e/stores/m.store.ts", "export const m = 1\n")
    put("e/stores/index.ts", 'export { m } from "./m.store.ts"\n')
    put("e/helpers/up.helpers.ts", 'import { m } from "../stores/index.ts"\nexport const up = m\n')
    put("e/index.ts", "export {}\n")
    const out = problems().join("\n")
    expect(out).toContain('e/services/s.service.ts: deep import "../helpers/a.helpers.ts"')
    expect(out).toContain("e/services/t.service.ts: import siblings directly")
    expect(out).toContain("e/helpers/up.helpers.ts: layer helpers must not import stores")
  })

  it("rejects a relative import without its explicit extension", () => {
    put("g/helpers/a.helpers.ts", "export const a = 1\n")
    put("g/helpers/b.helpers.ts", 'import { a } from "./a.helpers"\nexport const b = a\n')
    put("g/helpers/index.ts", 'export { b } from "./b.helpers.ts"\n')
    put("g/index.ts", "export {}\n")
    expect(problems().join("\n")).toContain(
      'g/helpers/b.helpers.ts: import "./a.helpers" needs its explicit .ts extension'
    )
  })

  it("rejects an oversized file and tests outside the pyramid", () => {
    put("f/helpers/big.helpers.ts", `${"export const a = 1\n".repeat(301)}`)
    put("f/helpers/index.ts", 'export { a } from "./big.helpers.ts"\n')
    put("f/index.ts", "export {}\n")
    put("f/tests/stray.test.ts", "export {}\n")
    put("f/tests/unit-test/loose.test.ts", "export {}\n")
    put("f/tests/unit-test/helpers/data.ts", "export {}\n")
    const out = problems().join("\n")
    expect(out).toContain("f/helpers/big.helpers.ts: over 300 lines")
    expect(out).toContain("f/tests/stray.test.ts: tests live in tests/")
    expect(out).toContain("f/tests/unit-test/loose.test.ts: a unit test sits in unit-test/")
    expect(out).toContain("f/tests/unit-test/helpers/data.ts: only fixtures/ and mocks/")
  })
})
