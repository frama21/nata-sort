// Rules and helpers shared by the structure check of the engines (structure-core.ts) and of the feature modules
// (structure-feature.ts). See check-structure.ts for what the rules are.
import { existsSync, readdirSync, statSync } from "node:fs"
import { dirname, join, resolve, sep } from "node:path"
import { isBarrel } from "./source-scan"

/** What a check shares: the `src` folder, the messages found so far and the path shown in them. */
export interface Ctx {
  src: string
  problems: string[]
  /** A path relative to `src`, with `/` separators. */
  rel: (path: string) => string
}

/** A resolved import: the file it lands on, and whether that file is a barrel (`index.ts`). */
export interface Hit {
  target: string
  isDir: boolean
}

export const MAX_LINES = 300
export const MAX_PAGE_LINES = 120

/** Folder kind -> the suffix every file in it carries, and its layer (imports point to a lower or equal layer). */
export const KINDS: Record<string, { suffix: string | RegExp; layer: number }> = {
  constants: { suffix: "constants", layer: 0 },
  types: { suffix: "types", layer: 0 },
  helpers: { suffix: "helpers", layer: 1 },
  schemas: { suffix: "schema", layer: 2 },
  services: { suffix: "service", layer: 2 },
  contexts: { suffix: "context", layer: 3 },
  stores: { suffix: "store", layer: 3 },
  hooks: { suffix: /^use[A-Z][A-Za-z0-9]*$/, layer: 4 }
}
/** Layers of the feature folders: the kinds above, then UI components and route pages. */
export const FEATURE_LAYERS: Record<string, number> = {
  ...Object.fromEntries(Object.entries(KINDS).map(([folder, k]) => [folder, k.layer])),
  components: 5,
  pages: 6
}
const SUFFIX_FOLDER = Object.fromEntries(
  Object.entries(KINDS).flatMap(([folder, k]) => (typeof k.suffix === "string" ? [[k.suffix, folder]] : []))
)
const UNIT_KINDS = ["constants", "types", "helpers", "schemas", "services", "stores", "contexts", "hooks"]
const FEATURE_UNIT_KINDS = [...UNIT_KINDS, "components", "pages"]
const TEST_DIRS = ["unit-test", "integration-test", "e2e-test", "fixtures", "mocks"]
export const MODULE_DIRS = [...Object.keys(KINDS), "components", "pages", "locales", "tests"]
export const MODULE_FILES = ["index.ts", "routes.ts", "README.md"]
export const COMPONENT_DIRS = ["components", "hooks", "types", "helpers", "constants", "tests"]
export const PURE_FOLDERS = new Set(["constants", "types", "helpers", "schemas", "services"])
// Packages the pure layers must not import (type-only imports are allowed in `types/`).
export const UI_PACKAGES = /^(react|react-dom|react-router|react-router-dom|react-i18next|zustand)(\/|$)/
export const PASCAL = /^[A-Z][A-Za-z0-9]*$/
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/

// Every file below a folder.
export const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap(name => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? walk(full) : [full]
  })
// Every folder below a folder.
export const dirs = (dir: string): string[] =>
  readdirSync(dir).flatMap(name => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? [full, ...dirs(full)] : []
  })
export const isSource = (file: string) => /\.tsx?$/.test(file)
export const lineCount = (text: string) => text.replace(/\n$/, "").split("\n").length

/**
 * Where an import specifier lands on disk.
 * @param ctx - The check context.
 * @param from - The importing file.
 * @param spec - The import specifier.
 * @returns The target file, or null for a package or a specifier that does not resolve.
 */
export const resolveImport = (ctx: Ctx, from: string, spec: string): Hit | null => {
  let base: string
  if (spec.startsWith("@/")) base = join(ctx.src, spec.slice(2))
  else if (spec.startsWith(".")) base = resolve(dirname(from), spec)
  else return null
  if (isSource(base) && existsSync(base)) return { target: base, isDir: base.endsWith(`${sep}index.ts`) }
  if (existsSync(base) && statSync(base).isDirectory()) return { target: join(base, "index.ts"), isDir: true }
  for (const ext of [".ts", ".tsx"])
    if (existsSync(base + ext)) return { target: base + ext, isDir: (base + ext).endsWith(`${sep}index.ts`) }
  return null
}

/**
 * The problems of the name of a source file: suffix of its kind folder, kebab-case topic, suffix in the right folder.
 * @param path - The file path shown in messages.
 * @param folder - The name of the folder that holds the file.
 * @param name - The file name.
 * @returns One message per violation.
 */
export const nameProblems = (path: string, folder: string, name: string): string[] => {
  const out: string[] = []
  const kind = KINDS[folder]
  if (kind) {
    if (typeof kind.suffix === "string") {
      if (!name.endsWith(`.${kind.suffix}.ts`))
        out.push(`${path}: files in ${folder}/ are named <topic>.${kind.suffix}.ts`)
      else if (!KEBAB.test(name.slice(0, -`.${kind.suffix}.ts`.length)))
        out.push(`${path}: the topic is kebab-case`)
    } else if (!kind.suffix.test(name.replace(/\.tsx?$/, ""))) out.push(`${path}: hooks are named useXxx.ts`)
  }
  const suffixed = /\.(constants|types|helpers|schema|service|context|store)\.ts$/.exec(name)
  if (suffixed && SUFFIX_FOLDER[suffixed[1]] !== folder)
    out.push(`${path}: *.${suffixed[1]}.ts lives in ${SUFFIX_FOLDER[suffixed[1]]}/`)
  return out
}

/**
 * The problems of a test file's place: `tests/<unit-test|integration-test|e2e-test|fixtures|mocks>/`.
 * @param path - The file path shown in messages.
 * @param parts - The path segments.
 * @param feature - True for a feature module (adds the components/pages kinds and the e2e-test rule).
 * @returns One message per violation.
 */
export const testProblems = (path: string, parts: string[], feature: boolean): string[] => {
  const out: string[] = []
  const name = parts.at(-1) as string
  const i = parts.indexOf("tests")
  const kindDir = parts[i + 1]
  const kinds = feature ? FEATURE_UNIT_KINDS : UNIT_KINDS
  if (!TEST_DIRS.includes(kindDir)) return [`${path}: tests live in tests/{${TEST_DIRS.join(",")}}/`]
  if (/\.(test|spec)\.tsx?$/.test(name)) {
    if (kindDir === "fixtures" || kindDir === "mocks") out.push(`${path}: a test file is not a fixture or mock`)
    if (kindDir === "unit-test" && !kinds.includes(parts[i + 2] ?? ""))
      out.push(`${path}: a unit test sits in unit-test/<${kinds.join("|")}>/ (what it tests)`)
    if (feature && /\.spec\.tsx?$/.test(name) !== (kindDir === "e2e-test"))
      out.push(`${path}: Playwright *.spec.ts files live in tests/e2e-test/, other tests elsewhere`)
  } else if (kindDir !== "fixtures" && kindDir !== "mocks")
    out.push(
      `${path}: only fixtures/ and mocks/ hold files that are not tests (shared e2e helpers live in src/test/)`
    )
  return out
}

/**
 * The problems of an `index.ts`: it only re-exports names, and never with `export *`.
 * @param path - The file path shown in messages.
 * @param text - The file text.
 * @returns One message per violation.
 */
export const barrelProblems = (path: string, text: string): string[] => {
  const out: string[] = []
  if (!isBarrel(text)) out.push(`${path}: a barrel only re-exports names (export { a } from "./a")`)
  if (/export\s+\*/.test(text)) out.push(`${path}: \`export *\` is forbidden`)
  return out
}
