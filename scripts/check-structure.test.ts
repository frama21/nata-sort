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

// Feature modules: every test builds its own tree of `src/features/m/...` files, so violations never leak between cases.
const dirsMade: string[] = []
afterAll(() => dirsMade.forEach(d => rmSync(d, { recursive: true, force: true })))
const EMPTY = "export {}\n"
// The files of a module `m` that follows every rule.
const clean = (): Record<string, string> => ({
  "index.ts": 'export { Thing } from "./components"\n',
  "routes.ts": 'export const routes = [() => import("./pages/ThingPage")]\n',
  "README.md": "# m\n",
  "locales/en.json": "{}\n",
  "locales/id.json": "{}\n",
  "constants/a.constants.ts": "export const A = 1\n",
  "constants/index.ts": 'export { A } from "./a.constants"\n',
  "types/a.types.ts": 'import type { ReactNode } from "react"\nexport interface PlainProps { c: ReactNode }\n',
  "types/index.ts": 'export type { PlainProps } from "./a.types"\n',
  "helpers/a.helpers.ts": 'import { A } from "../constants"\nexport const twice = () => A * 2\n',
  "helpers/index.ts": 'export { twice } from "./a.helpers"\n',
  "services/a.service.ts":
    'import { twice } from "../helpers"\nimport { x } from "@/features/other"\nimport { y } from "@/shared/lib/y"\nimport { z } from "@/core/session"\nexport const run = () => [twice(), x, y, z]\n',
  "services/index.ts": 'export { run } from "./a.service"\n',
  "stores/a.store.ts": "export const useA = () => 1\n",
  "stores/index.ts": 'export { useA } from "./a.store"\n',
  "hooks/useB.ts":
    'import { useState } from "react"\nimport { run } from "../services"\nexport const useB = () => [useState(1), run()]\n',
  "hooks/index.ts": 'export { useB } from "./useB"\n',
  "components/index.ts": 'export { Plain } from "./Plain"\nexport { Thing } from "./Thing"\n',
  "components/Plain.tsx":
    'import type { PlainProps } from "../types"\nexport const Plain = (p: PlainProps) => p.c\n',
  "components/Thing/Thing.tsx":
    'import { useBit } from "./hooks"\nimport { Sub } from "./components"\nexport const Thing = () => [useBit(), Sub]\n',
  "components/Thing/index.ts": 'export { Thing } from "./Thing"\nexport type { ThingProps } from "./types"\n',
  "components/Thing/hooks/useBit.ts": "export const useBit = () => 1\n",
  "components/Thing/hooks/index.ts": 'export { useBit } from "./useBit"\n',
  "components/Thing/types/thing.types.ts": "export interface ThingProps { a: 1 }\n",
  "components/Thing/types/index.ts": 'export type { ThingProps } from "./thing.types"\n',
  "components/Thing/components/Sub.tsx": "export const Sub = 1\n",
  "components/Thing/components/index.ts": 'export { Sub } from "./Sub"\n',
  "components/Thing/tests/unit-test/hooks/useBit.test.ts": EMPTY,
  "pages/ThingPage.tsx":
    'import { useB } from "../hooks"\nimport { Thing } from "../components"\nexport const ThingPage = () => [useB(), Thing]\n',
  "tests/unit-test/helpers/a.helpers.test.ts": EMPTY,
  "tests/unit-test/pages/ThingPage.test.tsx": EMPTY,
  "tests/integration-test/flow.test.tsx": EMPTY,
  "tests/e2e-test/thing.spec.ts": EMPTY,
  "tests/fixtures/data.ts": EMPTY,
  "tests/mocks/fake.ts": EMPTY
})
// Writes the module files under `src/features/<module>` (a `null` value drops a file), then checks the features scope.
const check = (files: Record<string, string | null>, options?: { pending?: string[] }, module = "m") => {
  const dir = mkdtempSync(join(tmpdir(), "nata-features-"))
  dirsMade.push(dir)
  const all = { ...clean(), ...files }
  for (const [path, text] of Object.entries(all)) {
    if (text === null) continue
    const file = join(dir, "src/features", module, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, text)
  }
  mkdirSync(join(dir, "src/features/other"), { recursive: true })
  writeFileSync(join(dir, "src/features/other/index.ts"), EMPTY)
  return checkStructure(dir, ["features"], { pending: ["other", ...(options?.pending ?? [])] }).join("\n")
}

describe("check-structure: feature modules", () => {
  it("accepts a module with every kind, a component folder, pages, routes, locales and a test pyramid", () => {
    expect(check({})).toBe("")
  })

  it("rejects loose files, unknown folders and a missing barrel in the module root", () => {
    const out = check({ "loose.ts": EMPTY, "lib/x.ts": EMPTY, "index.ts": null })
    expect(out).toContain("features/m/loose.ts: not allowed in a module root")
    expect(out).toContain("features/m/lib: not allowed in a module root")
    expect(out).toContain("features/m: every folder has an index.ts barrel")
  })

  it("rejects bad names, subfolders, empty folders and missing barrels in kind folders", () => {
    const out = check({
      "helpers/wrong.ts": EMPTY,
      "helpers/deep/x.helpers.ts": EMPTY,
      "services/x.helpers.ts": EMPTY,
      "hooks/notAHook.ts": EMPTY,
      "schemas/Bad_Topic.schema.ts": EMPTY,
      "stores/index.ts": null,
      "constants/index.ts": "export const A = 1\n",
      "constants/a.constants.ts": 'export * from "./b.constants"\n'
    })
    expect(out).toContain("features/m/helpers/wrong.ts: files in helpers/ are named <topic>.helpers.ts")
    expect(out).toContain("features/m/helpers/deep: helpers/ is flat")
    expect(out).toContain("features/m/services/x.helpers.ts")
    expect(out).toContain("*.helpers.ts lives in helpers/")
    expect(out).toContain("features/m/hooks/notAHook.ts: hooks are named useXxx.ts")
    expect(out).toContain("the topic is kebab-case")
    expect(out).toContain("features/m/stores: every folder has an index.ts barrel")
    expect(out).toContain("features/m/constants/index.ts: a barrel only re-exports names")
    const empty = check({ "schemas/index.ts": EMPTY })
    expect(empty).toContain("features/m/schemas: an empty folder")
    expect(check({ "index.ts": 'export * from "./components"\n' })).toContain(
      "features/m/index.ts: `export *` is forbidden"
    )
  })

  it("rejects wrong component, page and locale files", () => {
    const out = check({
      "components/lower.tsx": EMPTY,
      "components/Plain.types.ts": EMPTY,
      "components/Odd/index.ts": EMPTY,
      "components/Odd/extra.ts": EMPTY,
      "components/Odd/lib/x.ts": EMPTY,
      "components/bad/bad.tsx": EMPTY,
      "components/Thing/index.ts": 'export { Thing } from "./Thing"\nexport { useBit } from "./hooks"\n',
      "pages/Thing.tsx": EMPTY,
      "pages/index.ts": EMPTY,
      "pages/sub/XPage.tsx": EMPTY,
      "locales/x.ts": EMPTY
    })
    expect(out).toContain("features/m/components/lower.tsx: a plain component is a PascalCase Name.tsx")
    expect(out).toContain("features/m/components/Plain.types.ts: a plain component is a PascalCase Name.tsx")
    expect(out).toContain("*.types.ts lives in types/")
    expect(out).toContain("features/m/components/Odd: a component folder holds Odd.tsx")
    expect(out).toContain("features/m/components/Odd/extra.ts: not allowed in a component folder")
    expect(out).toContain("features/m/components/Odd/lib: not allowed in a component folder")
    expect(out).toContain("features/m/components/bad: a component folder is named PascalCase")
    expect(out).toContain("features/m/components/Thing/index.ts: the index of a component exports only")
    expect(out).toContain("features/m/pages/Thing.tsx: pages are named NamePage.tsx and have no barrel")
    expect(out).toContain("features/m/pages/index.ts: pages are named NamePage.tsx")
    expect(out).toContain("features/m/pages/sub: pages/ is flat")
    expect(out).toContain("features/m/locales/x.ts: locales/ holds only json files")
  })

  it("rejects an oversized file and an oversized page", () => {
    const out = check({
      "helpers/big.helpers.ts": "export const a = 1\n".repeat(301),
      "pages/BigPage.tsx": "export const a = 1\n".repeat(121),
      "pages/OkPage.tsx": "export const a = 1\n".repeat(120)
    })
    expect(out).toContain("features/m/helpers/big.helpers.ts: over 300 lines")
    expect(out).toContain("features/m/pages/BigPage.tsx: over 120 lines")
    expect(out).not.toContain("OkPage")
    expect(check({ "helpers/ok.helpers.ts": "export const a = 1\n".repeat(300) })).toBe("")
  })

  it("rejects deep imports, imports through the own barrel and imports that leave the module", () => {
    const out = check({
      "services/b.service.ts": 'import { twice } from "../helpers/a.helpers"\nexport const b = twice\n',
      "services/c.service.ts": 'import { run } from "./index"\nexport const c = run\n',
      "components/Plain.tsx": 'import { Sub } from "./Thing/components/Sub"\nexport const Plain = Sub\n',
      "routes.ts": 'import("./helpers/a.helpers")\nimport("./pages/ThingPage")\n',
      "helpers/up.helpers.ts": 'import { y } from "../../other"\nexport const up = y\n'
    })
    expect(out).toContain('features/m/services/b.service.ts: deep import "../helpers/a.helpers"')
    expect(out).toContain("features/m/services/c.service.ts: import siblings directly")
    expect(out).toContain('features/m/components/Plain.tsx: deep import "./Thing/components/Sub"')
    expect(out).toContain('features/m/routes.ts: deep import "./helpers/a.helpers"')
    expect(out).not.toContain('"./pages/ThingPage"')
    expect(out).toContain('features/m/helpers/up.helpers.ts: import "../../other" leaves the module')
  })

  it("rejects the wrong way to reach other modules, core engines and the app", () => {
    const out = check({
      "services/a.service.ts": [
        'import { x } from "@/features/other/helpers/a.helpers"',
        'import { m } from "@/features/m"',
        'import { c } from "@/core/project/catalog"',
        'import { a } from "@/app/config"',
        "export const run = [x, m, c, a]\n"
      ].join("\n")
    })
    expect(out).toContain(
      'deep import "@/features/other/helpers/a.helpers": use the public index "@/features/other"'
    )
    expect(out).toContain('import inside the module with relative paths, not "@/features/m"')
    expect(out).toContain('deep import "@/core/project/catalog": use the door of the engine')
    expect(out).toContain('a feature must not import "@/app/config"')
  })

  it("rejects an upward layer import and React in the pure layers, but allows type-only React in types/", () => {
    const out = check({
      "helpers/up.helpers.ts": 'import { useB } from "../hooks"\nexport const up = useB\n',
      "hooks/useC.ts": 'import { Plain } from "../components"\nexport const useC = Plain\n',
      "components/Plain.tsx": 'import { ThingPage } from "../pages/ThingPage"\nexport const Plain = ThingPage\n',
      "hooks/index.ts": 'export { useB } from "./useB"\nexport { useC } from "./useC"\n',
      "constants/b.constants.ts": 'import { useState } from "react"\nexport const B = useState\n',
      "services/z.service.ts":
        'import { create } from "zustand"\nimport "react-router"\nexport const z = create\n',
      "schemas/s.schema.ts": 'import { useTranslation } from "react-i18next"\nexport const s = useTranslation\n',
      "schemas/index.ts": 'export { s } from "./s.schema"\n',
      "types/b.types.ts": 'import { Thing } from "react"\nexport interface B { t: typeof Thing }\n'
    })
    expect(out).toContain('features/m/helpers/up.helpers.ts: layer helpers must not import hooks ("../hooks")')
    expect(out).toContain('features/m/hooks/useC.ts: layer hooks must not import components ("../components")')
    expect(out).toContain("features/m/components/Plain.tsx: layer components must not import pages")
    expect(out).toContain('features/m/constants/b.constants.ts: constants/ must not import "react"')
    expect(out).toContain('features/m/services/z.service.ts: services/ must not import "zustand"')
    expect(out).toContain('services/ must not import "react-router"')
    expect(out).toContain('features/m/schemas/s.schema.ts: schemas/ must not import "react-i18next"')
    expect(out).toContain('features/m/types/b.types.ts: types/ must not import "react"')
    expect(out).not.toContain("types/a.types.ts")
  })

  it("rejects tests outside the pyramid", () => {
    const out = check({
      "tests/stray.test.ts": EMPTY,
      "tests/unit-test/loose.test.ts": EMPTY,
      "tests/unit-test/helpers/data.ts": EMPTY,
      "tests/unit-test/helpers/a.spec.ts": EMPTY,
      "tests/e2e-test/helper.ts": EMPTY,
      "tests/e2e-test/a.test.ts": EMPTY,
      "tests/mocks/a.test.ts": EMPTY,
      "components/Thing/tests/stray.test.ts": EMPTY
    })
    expect(out).toContain("features/m/tests/stray.test.ts: tests live in tests/")
    expect(out).toContain("features/m/tests/unit-test/loose.test.ts: a unit test sits in unit-test/")
    expect(out).toContain("features/m/tests/unit-test/helpers/data.ts: only fixtures/ and mocks/")
    expect(out).toContain(
      "features/m/tests/unit-test/helpers/a.spec.ts: Playwright *.spec.ts files live in tests/e2e-test/"
    )
    expect(out).toContain("features/m/tests/e2e-test/helper.ts: only fixtures/ and mocks/")
    expect(out).toContain(
      "features/m/tests/e2e-test/a.test.ts: Playwright *.spec.ts files live in tests/e2e-test/"
    )
    expect(out).toContain("features/m/tests/mocks/a.test.ts: a test file is not a fixture or mock")
    expect(out).toContain("features/m/components/Thing/tests/stray.test.ts: tests live in tests/")
  })

  it("skips modules in the pending list, and checks every other module by default", () => {
    const bad = { "loose.ts": EMPTY }
    expect(check(bad, { pending: ["m"] })).toBe("")
    expect(check(bad, undefined, "m")).toContain("features/m/loose.ts")
    const dir = mkdtempSync(join(tmpdir(), "nata-features-"))
    dirsMade.push(dir)
    mkdirSync(join(dir, "src/features/zz-new"), { recursive: true })
    writeFileSync(join(dir, "src/features/zz-new/loose.ts"), EMPTY)
    writeFileSync(join(dir, "src/features/readme.txt"), "not a module\n")
    expect(checkStructure(dir, ["features"]).join("\n")).toContain("features/zz-new/loose.ts")
  })
})
