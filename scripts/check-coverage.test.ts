// The coverage gate (scripts/check-coverage.ts) must fail on a regression and read lcov and paths the way bun writes them.
import { describe, expect, it } from "bun:test"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  byArea,
  executableLines,
  isCounted,
  parseLcov,
  regressions as coverageRegressions,
  withMissing
} from "./check-coverage.ts"

const LCOV = `TN:
SF:/repo/src/shared/lib/a.ts
DA:1,3
DA:2,0
DA:3,1
LF:3
LH:2
end_of_record
SF:src/shared/stores/s.ts
DA:1,0
DA:2,0
LF:2
LH:0
end_of_record
SF:/repo/src/shared/lib/tests/unit-test/a.test.ts
DA:1,1
end_of_record
SF:/repo/mcp/server.ts
DA:1,1
end_of_record
SF:/repo/mcp/tests/server.test.ts
DA:1,1
end_of_record
SF:/repo/scripts/x.ts
DA:1,1
end_of_record
`

describe("coverage gate", () => {
  it("parses lcov per file with repo-relative paths, dropping tests and files outside src and mcp", () => {
    expect(parseLcov(LCOV, "/repo")).toEqual({
      "src/shared/lib/a.ts": { total: 3, covered: 2 },
      "src/shared/stores/s.ts": { total: 2, covered: 0 },
      "mcp/server.ts": { total: 1, covered: 1 }
    })
  })

  it("leaves out tests, helpers, declarations, barrels and type-only modules", () => {
    for (const p of [
      "src/app/main.tsx",
      "src/a/b.test.tsx",
      "src/a/__tests__/b.ts",
      "src/a/tests/unit-test/b.ts",
      "mcp/tests/server.test.ts",
      "src/test/setup.ts",
      "src/a/types.d.ts",
      "src/a/index.ts",
      "src/shared/types/media.types.ts",
      "scripts/check-coverage.ts"
    ])
      expect(isCounted(p), p).toBe(false)
    for (const p of ["src/a/b.ts", "src/a/b.tsx", "src/a/index.tsx", "mcp/server.ts"])
      expect(isCounted(p), p).toBe(true)
  })

  it("estimates executable lines without blanks, comments, imports and type-only lines", () => {
    const text = `import { a } from "./a"
export type { B } from "./b"
/** Doc. */
// why
type T = { x: number }
export interface I {
}

/*
 * block
 */
export const f = () => {
  return 1
}
`
    expect(executableLines(text)).toBe(2)
  })

  it("counts a source file no test loaded as fully uncovered and keeps the loaded ones", () => {
    const files = { "src/shared/lib/a.ts": { total: 3, covered: 2 } }
    const sources = {
      "src/shared/lib/a.ts": "x\ny\nz\nw\n",
      "src/shared/lib/b.ts": "import x from 'x'\n\nexport const b = 1\nexport const c = 2\n",
      "src/shared/lib/b.test.ts": "test()\n",
      "src/shared/lib/index.ts": "export * from './b'\n"
    }
    expect(withMissing(files, sources)).toEqual({
      "src/shared/lib/a.ts": { total: 3, covered: 2 },
      "src/shared/lib/b.ts": { total: 2, covered: 0 }
    })
  })

  it("is not fooled by a checkout directory named like a source folder (/app)", () => {
    const parsed = parseLcov("SF:/app/src/shared/stores/s.ts\nDA:1,1\nDA:2,0\nend_of_record\n", "/app")
    expect(Object.keys(parsed)).toEqual(["src/shared/stores/s.ts"])
    expect(byArea(parsed, "/app").stores).toBe(50)
  })

  it("sums lines per area, the first matching area wins and the unmatched go to other", () => {
    const files = {
      "/repo/src/features/x/hooks/useThing.ts": { total: 10, covered: 5 },
      "src/core/ports/config.ts": { total: 4, covered: 3 },
      "src/shared/stores/s.ts": { total: 10, covered: 10 },
      "src/shared/lib/a.ts": { total: 3, covered: 2 },
      "src/features/x/components/Y.tsx": { total: 10, covered: 6 },
      "src/features/x/services/x.service.ts": { total: 10, covered: 1 },
      "src/app/routes/r.ts": { total: 4, covered: 4 },
      "mcp/server.ts": { total: 2, covered: 1 },
      "src/misc.ts": { total: 2, covered: 1 }
    }
    expect(byArea(files, "/repo")).toEqual({
      core: 75,
      hooks: 50,
      stores: 100,
      "shared-lib": 66.7,
      ui: 60,
      "feature-logic": 10,
      app: 100,
      mcp: 50,
      other: 50
    })
  })

  it("fails an area below its baseline and passes one within the slack or above", () => {
    expect(coverageRegressions({ ui: 35 }, { ui: 35 })).toEqual([])
    expect(coverageRegressions({ ui: 34.8 }, { ui: 35 })).toEqual([])
    expect(coverageRegressions({ ui: 34 }, { ui: 35 })).toHaveLength(1)
    expect(coverageRegressions({}, { ui: 35 })).toHaveLength(1)
  })

  it("exits 1 on a regression from the command line and --update rewrites the baseline", () => {
    const dir = mkdtempSync(join(tmpdir(), "cov-"))
    try {
      mkdirSync(join(dir, "src/shared/lib"), { recursive: true })
      mkdirSync(join(dir, "mcp"))
      mkdirSync(join(dir, "scripts"))
      mkdirSync(join(dir, "coverage"))
      writeFileSync(join(dir, "src/shared/lib/a.ts"), "export const a = 1\nexport const b = 2\n")
      writeFileSync(join(dir, "coverage/lcov.info"), "SF:src/shared/lib/a.ts\nDA:1,1\nDA:2,0\nend_of_record\n")
      const script = join(import.meta.dir, "check-coverage.ts")
      const run = (...args: string[]) => spawnSync("bun", [script, ...args], { cwd: dir, encoding: "utf8" })
      writeFileSync(join(dir, "scripts/coverage-baseline.json"), JSON.stringify({ "shared-lib": 90 }))
      expect(run().status).toBe(1)
      expect(run("--update").status).toBe(0)
      expect(JSON.parse(readFileSync(join(dir, "scripts/coverage-baseline.json"), "utf8"))).toEqual({
        "shared-lib": 50
      })
      expect(run().status).toBe(0)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
