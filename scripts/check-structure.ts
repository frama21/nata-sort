#!/usr/bin/env node
// Folder and file structure of "Structure Base Code Project Frontend ReactJS" (section 4.1 and 9), for the folders
// in SCOPES: one folder per kind of content, one suffixed file per topic, a barrel in every folder, imports only through
// barrels, layers pointing down, size limits, and the test pyramid layout. Two kinds of scope:
// - `core` (engines): explicit `.ts` extensions on relative imports (so Node type stripping can run core), engine doors.
// - `features` (`src/features/<module>`): React kinds (`components/`, `pages/`, `locales/`), extension-less imports,
//   pages that only orchestrate, no React in the pure layers, other modules only through their `index.ts`.
// The rules that need the syntax tree (types, constants, hooks and `export *` outside their folders, hook calls in
// pages) are the oxlint rule `nata/structure`.
// Usage: bun scripts/check-structure.ts   (exit 1 on any violation)
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { basename, dirname, join, relative, resolve, sep } from "node:path"

/** Folders under `src/` the rules apply to. PENDING (not yet restructured): shared, app. */
export const SCOPES = ["core", "features"]
/**
 * Modules under `src/features` that are exempt until they are restructured. Shrink this list as each module is
 * moved; when it is empty every feature module must follow the rules.
 */
export const PENDING = ["sorter", "media"]
const MAX_LINES = 300
const MAX_PAGE_LINES = 120

/** Folder kind -> the suffix every file in it carries, and its layer (imports point to a lower or equal layer). */
const KINDS: Record<string, { suffix: string | RegExp; layer: number }> = {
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
const FEATURE_LAYERS: Record<string, number> = {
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
const MODULE_DIRS = [...Object.keys(KINDS), "components", "pages", "locales", "tests"]
const MODULE_FILES = ["index.ts", "routes.ts", "README.md"]
const COMPONENT_DIRS = ["components", "hooks", "types", "helpers", "constants", "tests"]
const PURE_FOLDERS = ["constants", "types", "helpers", "schemas", "services"]
/** Packages the pure layers must not import (type-only imports are allowed in `types/`). */
const UI_PACKAGES = /^(react|react-dom|react-router|react-router-dom|react-i18next|zustand)(\/|$)/
const PASCAL = /^[A-Z][A-Za-z0-9]*$/
const BARREL = /^\s*(export\s+(type\s+)?\{[^}]*\}\s+from\s+"[^"]+"\s*;?\s*)*$/
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/
const IMPORT_RE =
  /(?:^|\n)\s*(?:import|export)\s+(?<type>type\s+)?(?:[^"';]*?\sfrom\s+)?["'](?<spec>[^"']+)["']|import\(\s*["'](?<dyn>[^"']+)["']\s*\)/g

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap(name => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? walk(full) : [full]
  })
const dirs = (dir: string): string[] =>
  readdirSync(dir).flatMap(name => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? [full, ...dirs(full)] : []
  })
const lineCount = (text: string) => text.replace(/\n$/, "").split("\n").length

/**
 * The problems of the name of a source file: suffix of its kind folder, kebab-case topic, suffix in the right folder.
 * @param path - The file path shown in messages.
 * @param folder - The name of the folder that holds the file.
 * @param name - The file name.
 * @returns One message per violation.
 */
const nameProblems = (path: string, folder: string, name: string): string[] => {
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
const testProblems = (path: string, parts: string[], feature: boolean): string[] => {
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

/** Checking options: `pending` replaces PENDING (modules under `src/features` that are exempt). */
export interface StructureOptions {
  pending?: string[]
}

/**
 * Checks the structure rules under `<root>/src/<scope>` for every scope.
 * @param root - The repository root.
 * @param scopes - Folders under `src/` to check: `features` uses the feature rules, any other name the core rules.
 * @param options - Optional overrides, e.g. the pending feature modules.
 * @returns One message per violation, empty when the structure is right.
 */
export const checkStructure = (
  root: string,
  scopes: string[] = SCOPES,
  options: StructureOptions = {}
): string[] => {
  const pending = options.pending ?? PENDING
  const problems: string[] = []
  const src = join(root, "src")
  const rel = (p: string) => relative(src, p).split(sep).join("/")
  const resolveImport = (from: string, spec: string): { target: string; isDir: boolean } | null => {
    let base: string
    if (spec.startsWith("@/")) base = join(src, spec.slice(2))
    else if (spec.startsWith(".")) base = resolve(dirname(from), spec)
    else return null
    if (/\.tsx?$/.test(base) && existsSync(base)) return { target: base, isDir: base.endsWith(`${sep}index.ts`) }
    if (existsSync(base) && statSync(base).isDirectory()) return { target: join(base, "index.ts"), isDir: true }
    for (const ext of [".ts", ".tsx"])
      if (existsSync(base + ext)) return { target: base + ext, isDir: (base + ext).endsWith(`${sep}index.ts`) }
    return null
  }

  const checkCore = (top: string) => {
    for (const dir of dirs(top)) {
      const parts = rel(dir).split("/")
      if (parts.includes("tests")) continue
      const entries = readdirSync(dir)
      const hasCode = entries.some(f => /\.tsx?$/.test(f)) || dirs(dir).length > 0
      if (hasCode && !entries.includes("index.ts"))
        problems.push(`${rel(dir)}: every folder has an index.ts barrel`)
    }
    for (const file of walk(top).filter(f => /\.tsx?$/.test(f))) {
      const path = rel(file)
      const parts = path.split("/")
      const name = parts.at(-1) as string
      const text = readFileSync(file, "utf8")
      if (parts.includes("tests")) {
        problems.push(...testProblems(path, parts, false))
        continue
      }
      // Placement and names.
      const folder = parts.at(-2) as string
      if (name !== "index.ts") {
        if (!KINDS[folder])
          problems.push(`${path}: only index.ts sits outside a kind folder (${Object.keys(KINDS).join(", ")})`)
        problems.push(...nameProblems(path, folder, name))
      } else if (!BARREL.test(text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")))
        problems.push(`${path}: a barrel only re-exports names (export { a } from "./a")`)
      if (name === "index.ts" && /export\s+\*/.test(text)) problems.push(`${path}: \`export *\` is forbidden`)
      if (lineCount(text) > MAX_LINES) problems.push(`${path}: over ${MAX_LINES} lines, split it by topic`)
      // Imports.
      for (const m of text.matchAll(IMPORT_RE)) {
        const spec = (m.groups?.spec ?? m.groups?.dyn) as string
        const hit = resolveImport(file, spec)
        if (!hit) continue
        if (spec.startsWith(".") && !/\.tsx?$/.test(spec))
          problems.push(
            `${path}: import "${spec}" needs its explicit .ts extension (or /index.ts for a barrel): \`node mcp/server.ts\` runs core as it is`
          )
        const targetDir = dirname(hit.target)
        if (!hit.isDir && targetDir !== dirname(file) && !spec.startsWith("@/"))
          problems.push(`${path}: deep import "${spec}": import another folder through its barrel`)
        if (
          !hit.isDir &&
          spec.startsWith("@/") &&
          rel(hit.target).split("/").length > 2 &&
          !parts.slice(0, 2).every((p, i) => rel(hit.target).split("/")[i] === p)
        )
          problems.push(`${path}: deep import "${spec}": use the door of the engine`)
        if (hit.isDir && targetDir === dirname(file))
          problems.push(`${path}: import siblings directly, not through their own barrel "${spec}"`)
        // Layers: the kind folder of each side.
        const kindOfPath = (p: string) =>
          rel(p)
            .split("/")
            .slice(0, -1)
            .findLast(s => KINDS[s])
        const from = kindOfPath(file)
        const to = hit.isDir
          ? KINDS[rel(targetDir).split("/").at(-1) as string]
            ? rel(targetDir).split("/").at(-1)
            : undefined
          : kindOfPath(hit.target)
        if (from && to && KINDS[to].layer > KINDS[from].layer)
          problems.push(`${path}: layer ${from} must not import ${to} ("${spec}")`)
      }
    }
  }

  /**
   * One feature module: the placement of folders and files (walking from the module root and into component folders),
   * then the per-file rules (barrel content, size, imports, layers, tests).
   * @param mod - Absolute path of `src/features/<module>`.
   */
  const checkFeature = (mod: string) => {
    const name = basename(mod)
    const inFolder = (p: string, f: string) => rel(p).split("/").includes(f)
    // Placement. `unit` is the module root or a component folder (a mini-module).
    const walkFolder = (dir: string, kind: string) => {
      const path = rel(dir)
      const entries = readdirSync(dir, { withFileTypes: true })
      if (kind !== "pages" && !entries.some(e => e.name !== "index.ts"))
        problems.push(`${path}: an empty folder, create it only when it has content`)
      if (kind !== "pages" && !entries.some(e => e.name === "index.ts"))
        problems.push(`${path}: every folder has an index.ts barrel`)
      for (const e of entries) {
        const full = join(dir, e.name)
        const p = rel(full)
        if (e.isDirectory()) {
          if (kind !== "components") problems.push(`${p}: ${kind}/ is flat, subfolders are not allowed`)
          else if (!PASCAL.test(e.name)) problems.push(`${p}: a component folder is named PascalCase`)
          else walkUnit(full, "component")
        } else if (e.name === "index.ts" && kind !== "pages") continue
        else if (kind === "components") {
          if (!/^[A-Z][A-Za-z0-9]*\.tsx$/.test(e.name))
            problems.push(
              `${p}: a plain component is a PascalCase Name.tsx (its hooks, types and constants live in module folders)`
            )
        } else if (kind === "pages") {
          if (!/^[A-Z][A-Za-z0-9]*Page\.tsx$/.test(e.name))
            problems.push(`${p}: pages are named NamePage.tsx and have no barrel`)
        } else if (!KINDS[kind]) problems.push(`${p}: unexpected file`)
      }
    }
    const walkUnit = (dir: string, unit: "module" | "component") => {
      const allowedDirs = unit === "module" ? MODULE_DIRS : COMPONENT_DIRS
      const allowedFiles = unit === "module" ? MODULE_FILES : [`${basename(dir)}.tsx`, "index.ts"]
      const entries = readdirSync(dir, { withFileTypes: true })
      for (const e of entries) {
        const full = join(dir, e.name)
        if (e.isDirectory()) {
          if (!allowedDirs.includes(e.name))
            problems.push(
              `${rel(full)}: not allowed in a ${unit === "module" ? "module root" : "component folder"} (${allowedDirs.join(", ")})`
            )
          else if (e.name === "locales") {
            for (const f of walk(full).filter(f => !f.endsWith(".json")))
              problems.push(`${rel(f)}: locales/ holds only json files`)
          } else if (e.name !== "tests") walkFolder(full, e.name)
        } else if (!allowedFiles.includes(e.name))
          problems.push(
            `${rel(full)}: not allowed in a ${unit === "module" ? "module root" : "component folder"} (${allowedFiles.join(", ")})`
          )
      }
      if (!entries.some(e => e.name === "index.ts"))
        problems.push(`${rel(dir)}: every folder has an index.ts barrel`)
      if (unit === "component" && !entries.some(e => e.name === `${basename(dir)}.tsx`))
        problems.push(`${rel(dir)}: a component folder holds ${basename(dir)}.tsx`)
    }
    walkUnit(mod, "module")

    // Per-file rules.
    const inside = (p: string) => p.startsWith(mod + sep)
    const layerOf = (p: string) =>
      relative(mod, p)
        .split(sep)
        .slice(0, -1)
        .findLast(s => Object.hasOwn(FEATURE_LAYERS, s))
    for (const file of walk(mod).filter(f => /\.tsx?$/.test(f))) {
      const path = rel(file)
      const parts = path.split("/")
      const fname = parts.at(-1) as string
      const text = readFileSync(file, "utf8")
      if (parts.includes("tests")) {
        problems.push(...testProblems(path, parts, true))
        continue
      }
      const folder = parts.at(-2) as string
      const own = layerOf(file)
      if (fname !== "index.ts") problems.push(...nameProblems(path, folder, fname))
      else {
        if (!BARREL.test(text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")))
          problems.push(`${path}: a barrel only re-exports names (export { a } from "./a")`)
        if (/export\s+\*/.test(text)) problems.push(`${path}: \`export *\` is forbidden`)
        const unitName = parts.at(-2) as string
        if (inFolder(file, "components") && PASCAL.test(unitName) && folder !== "components")
          for (const m of text.matchAll(/from\s+"([^"]+)"/g))
            if (m[1] !== `./${unitName}` && m[1] !== "./types")
              problems.push(`${path}: the index of a component exports only the component and its props type`)
      }
      const max = own === "pages" ? MAX_PAGE_LINES : MAX_LINES
      if (lineCount(text) > max) problems.push(`${path}: over ${max} lines, split it by topic`)
      // Imports.
      for (const m of text.matchAll(IMPORT_RE)) {
        const spec = (m.groups?.spec ?? m.groups?.dyn) as string
        if (UI_PACKAGES.test(spec) && own && PURE_FOLDERS.includes(own) && !(own === "types" && m.groups?.type))
          problems.push(
            `${path}: ${own}/ must not import "${spec}" (no React, router, i18n or zustand in this layer)`
          )
        if (/^@\/app(\/|$)/.test(spec))
          problems.push(`${path}: a feature must not import "${spec}" (app sits above features)`)
        const other = /^@\/features\/([^/]+)(\/.*)?$/.exec(spec)
        if (other) {
          if (other[1] === name)
            problems.push(`${path}: import inside the module with relative paths, not "${spec}"`)
          else if (other[2])
            problems.push(`${path}: deep import "${spec}": use the public index "@/features/${other[1]}"`)
          continue
        }
        if (/^@\/core\//.test(spec) && !/^@\/core\/[^/]+$/.test(spec)) {
          problems.push(`${path}: deep import "${spec}": use the door of the engine "@/core/<engine>"`)
          continue
        }
        const hit = resolveImport(file, spec)
        if (!hit || spec.startsWith("@/")) continue
        if (!inside(hit.target)) {
          problems.push(`${path}: import "${spec}" leaves the module: use "@/features/<module>" or "@/shared/..."`)
          continue
        }
        const targetDir = dirname(hit.target)
        const route = fname === "routes.ts" && /^\.\/pages\/[^/]+$/.test(spec)
        if (!hit.isDir && targetDir !== dirname(file) && !route)
          problems.push(`${path}: deep import "${spec}": import another folder through its barrel`)
        if (hit.isDir && targetDir === dirname(file))
          problems.push(`${path}: import siblings directly, not through their own barrel "${spec}"`)
        const to = layerOf(hit.target)
        if (own && to && FEATURE_LAYERS[to] > FEATURE_LAYERS[own])
          problems.push(`${path}: layer ${own} must not import ${to} ("${spec}")`)
      }
    }
  }

  for (const scope of scopes) {
    const top = join(src, scope)
    if (!existsSync(top)) continue
    if (scope !== "features") checkCore(top)
    else
      for (const mod of readdirSync(top))
        if (!pending.includes(mod) && statSync(join(top, mod)).isDirectory()) checkFeature(join(top, mod))
  }
  return problems
}

if (import.meta.main) {
  const problems = checkStructure(process.cwd())
  if (problems.length) {
    console.error(`Structure check failed (${problems.length}):\n- ${problems.join("\n- ")}`)
    process.exit(1)
  }
  console.log(
    `Structure check passed: ${SCOPES.join(", ")} (pending modules in features: ${PENDING.join(", ") || "none"}).`
  )
}
