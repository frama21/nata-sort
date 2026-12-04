// @vitest-environment node
import { spawnSync } from "node:child_process"
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, it } from "vitest"

// The project's own lint rules (oxlint/plugin.ts) are checked by running oxlint on small files: one that must
// pass and one that must fail, as in an ESLint RuleTester.
const ROOT = process.cwd()
const dir = mkdtempSync(join(tmpdir(), "nata-oxlint-"))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

writeFileSync(
  join(dir, ".oxlintrc.json"),
  JSON.stringify({
    jsPlugins: [join(ROOT, "oxlint/plugin.ts")],
    categories: { correctness: "off" },
    rules: { "nata/require-jsdoc": "error", "nata/check-param-names": "error" }
  })
)

const lint = (name: string, code: string) => {
  writeFileSync(join(dir, name), code)
  const run = spawnSync(
    join(ROOT, "node_modules/.bin/oxlint"),
    ["-c", join(dir, ".oxlintrc.json"), join(dir, name)],
    {
      encoding: "utf8"
    }
  )
  return { ok: run.status === 0, out: run.stdout + run.stderr }
}

describe("nata/require-jsdoc", () => {
  it("accepts a documented function, exported or not", () => {
    expect(lint("a.ts", "/** Adds. */\nfunction add(a: number) {\n  return a\n}\nadd(1)\n").ok).toBe(true)
    expect(lint("b.ts", "/**\n * Adds.\n */\nexport function add(a: number) {\n  return a\n}\n").ok).toBe(true)
    expect(lint("c.ts", "/** Adds. */\nexport default function add() {}\n").ok).toBe(true)
  })

  it("accepts arrow functions and overload signatures without a doc block", () => {
    expect(lint("d.ts", "export const add = (a: number) => a\n").ok).toBe(true)
    expect(
      lint(
        "e.ts",
        "export function f(a: string): void\nexport function f(a: number): void\n/** Doc. */\nexport function f() {}\n"
      ).ok
    ).toBe(true)
  })

  it("reports a function declaration without a JSDoc block, or with a plain comment", () => {
    const bare = lint("f.ts", "export function add(a: number) {\n  return a\n}\n")
    expect(bare.ok).toBe(false)
    expect(bare.out).toContain("Missing JSDoc comment for function 'add'")
    expect(lint("g.ts", "// Adds.\nfunction add() {}\nadd()\n").ok).toBe(false)
  })
})

describe("nata/check-param-names", () => {
  it("accepts matching names, optional and rest forms, nested entries and destructured roots", () => {
    const ok = [
      "/**\n * Doc.\n * @param a - A.\n * @param [b] - B.\n * @param {...number} rest - R.\n */\nexport function f(a: number, b?: number, ...rest: number[]) {\n  return [a, b, rest]\n}\n",
      "/**\n * Doc.\n * @param props - P.\n * @param props.x - X.\n */\nexport const g = ({ x }: { x: number }) => x\n"
    ]
    ok.forEach((code, i) => expect(lint(`p${i}.ts`, code).ok).toBe(true))
  })

  it("reports a wrong name and a @param with no parameter", () => {
    const wrong = lint(
      "q.ts",
      "/**\n * Doc.\n * @param wrong - W.\n */\nexport function f(right: number) {\n  return right\n}\n"
    )
    expect(wrong.ok).toBe(false)
    expect(wrong.out).toContain('Expected @param names to be "right". Got "wrong"')
    const extra = lint("r.ts", "/**\n * Doc.\n * @param a - A.\n */\nexport const h = () => 1\n")
    expect(extra.out).toContain('@param "a" does not exist in the signature')
  })
})

describe(".oxlintrc.json", () => {
  it("has one boundary override per feature folder, so a new feature cannot slip past the import rules", () => {
    const features = readdirSync(join(ROOT, "src/features"), { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => d.name)
      .sort()
    const config = JSON.parse(readFileSync(join(ROOT, ".oxlintrc.json"), "utf8")) as {
      overrides: { files: string[] }[]
    }
    const covered = config.overrides
      .flatMap(o => o.files)
      .flatMap(f => /^src\/features\/([^/]+)\/\*\*/.exec(f)?.[1] ?? [])
      .sort()
    expect(covered).toEqual(features)
  })
})
