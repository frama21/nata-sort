import "@/test/node-env"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, it } from "bun:test"
import { PENDING } from "../../../../../oxlint/structure"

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
    rules: { "nata/require-jsdoc": "error", "nata/check-param-names": "error", "nata/structure": "error" }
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

describe("nata/structure", () => {
  // The rule looks at the path: only files under src/core (not tests/) are checked, by the folder they sit in.
  const at = (path: string, code: string) => {
    const full = join(dir, "src/core", path)
    mkdirSync(join(full, ".."), { recursive: true })
    return lint(join("src/core", path), code)
  }

  it("keeps types, constants and hooks in their folders", () => {
    expect(at("x/types/a.types.ts", "export interface A { a: 1 }\nexport type B = A\n").ok).toBe(true)
    expect(at("x/constants/a.constants.ts", "export const MAX_A = 1\n").ok).toBe(true)
    expect(at("x/hooks/useA.ts", "export const useA = () => 1\n").ok).toBe(true)
    expect(at("x/services/a.service.ts", "export interface A { a: 1 }\n").out).toContain("Interfaces live in")
    expect(at("x/services/b.service.ts", "export type B = 1\n").out).toContain("Types live in")
    expect(at("x/services/c.service.ts", "export const MAX_A = 1\n").out).toContain("lives in `constants/")
    expect(at("x/constants/d.constants.ts", "export const maxA = 1\n").out).toContain("UPPER_SNAKE_CASE")
    expect(at("x/helpers/e.helpers.ts", "export const useA = () => 1\n").out).toContain("lives in `hooks/")
    expect(at("x/helpers/f.helpers.ts", "export function useB() {}\n").out).toContain("lives in `hooks/")
  })

  it("forbids export * and ignores tests and files outside src/core", () => {
    expect(at("x/index.ts", 'export * from "./a"\n').out).toContain("`export *` is forbidden")
    expect(
      at("x/tests/unit-test/helpers/a.test.ts", "export interface A { a: 1 }\nexport const MAX_A = 1\n").ok
    ).toBe(true)
    expect(lint("elsewhere.ts", "export interface A { a: 1 }\nexport const MAX_A = 1\n").ok).toBe(true)
  })
})

describe("nata/structure in feature modules", () => {
  // `src/features/<module>/...`: the same syntax rules as core, plus components/pages and the page hook rule.
  const feat = (path: string, code: string) => {
    mkdirSync(join(dir, "src/features", path, ".."), { recursive: true })
    return lint(join("src/features", path), code)
  }

  it("keeps types, constants and hooks in their folders, also inside a component folder", () => {
    expect(feat("m/types/a.types.ts", "export interface A { a: 1 }\n").ok).toBe(true)
    expect(feat("m/components/Box/types/box.types.ts", "export type B = 1\n").ok).toBe(true)
    expect(feat("m/components/Box/hooks/useBox.ts", "export const useBox = () => 1\n").ok).toBe(true)
    expect(feat("m/components/Box/constants/box.constants.ts", "export const BOX = 1\n").ok).toBe(true)
    expect(feat("m/components/Box.tsx", "export interface BoxProps { a: 1 }\n").out).toContain(
      "Interfaces live in"
    )
    expect(feat("m/components/Box/Box.tsx", "const BOX = 1\nexport const Box = BOX\n").out).toContain(
      "lives in `constants/"
    )
    expect(feat("m/components/Card.tsx", "export function useCard() {}\n").out).toContain("lives in `hooks/")
    expect(feat("m/pages/APage.tsx", "export const useAPage = () => 1\n").out).toContain("lives in `hooks/")
    expect(feat("m/index.ts", 'export * from "./a"\n').out).toContain("`export *` is forbidden")
  })

  it("lets a page call its view-model hook, and forbids React state and effect hooks in pages", () => {
    const page = (name: string, body: string) =>
      feat(
        `m/pages/${name}Page.tsx`,
        `import { useState } from "react"\nexport const ${name}Page = () => {\n${body}\n}\n`
      )
    expect(page("Ok", "  return useProjectPage()").ok).toBe(true)
    for (const hook of [
      "useEffect",
      "useState",
      "useReducer",
      "useMemo",
      "useCallback",
      "useRef",
      "useLayoutEffect"
    ])
      expect(page(`X${hook}`, `  return ${hook}()`).out).toContain(`Pages only orchestrate: ${hook}`)
    expect(page("Member", "  return React.useRef(1)").out).toContain("Pages only orchestrate: useRef")
    expect(feat("m/components/Card.tsx", "export const Card = () => useState(1)\n").ok).toBe(true)
  })

  it("ignores tests, pending modules and files outside a scope", () => {
    expect(
      feat("m/tests/unit-test/helpers/a.test.ts", "export interface A { a: 1 }\nexport const MAX_A = 1\n").ok
    ).toBe(true)
    for (const pending of PENDING)
      expect(
        feat(`${pending}/services/a.service.ts`, "export interface A { a: 1 }\nexport const MAX_A = 1\n").ok
      ).toBe(true)
    expect(feat("zz-new/services/a.service.ts", "export interface A { a: 1 }\n").ok).toBe(false)
  })
})
