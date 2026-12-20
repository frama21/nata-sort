#!/usr/bin/env node
// Folder and file structure of "Structure Base Code Project Frontend ReactJS" (section 4.1 and 9), for the folders
// in SCOPES: one folder per kind of content, one suffixed file per topic, a barrel in every folder, imports only through
// barrels (imported as `../x/index.ts`, with explicit `.ts` extensions so Node type stripping can run core),
// layers pointing down, size limits, and the test pyramid layout. The rules that need the syntax tree
// (types, constants, hooks and `export *` outside their folders) are the oxlint rule `nata/structure`.
// Usage: bun scripts/check-structure.ts   (exit 1 on any violation)
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join, relative, resolve, sep } from "node:path"

/** Folders under `src/` the rules apply to. PENDING (not yet restructured): features, shared, app. */
export const SCOPES = ["core"]
const MAX_LINES = 300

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
const SUFFIX_FOLDER = Object.fromEntries(
  Object.entries(KINDS).flatMap(([folder, k]) => (typeof k.suffix === "string" ? [[k.suffix, folder]] : []))
)
const UNIT_KINDS = ["constants", "types", "helpers", "schemas", "services", "stores", "contexts", "hooks"]
const TEST_DIRS = ["unit-test", "integration-test", "e2e-test", "fixtures", "mocks"]
const BARREL = /^\s*(export\s+(type\s+)?\{[^}]*\}\s+from\s+"[^"]+"\s*;?\s*)*$/
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/
const IMPORT_RE =
  /(?:^|\n)\s*(?:import|export)\s+(?:type\s+)?(?:[^"';]*?\sfrom\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g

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

/**
 * Checks the structure rules under `<root>/src/<scope>` for every scope.
 * @param root - The repository root.
 * @param scopes - Folders under `src/` to check.
 * @returns One message per violation, empty when the structure is right.
 */
export const checkStructure = (root: string, scopes: string[] = SCOPES): string[] => {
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
    for (const ext of [".ts", ".tsx"]) if (existsSync(base + ext)) return { target: base + ext, isDir: false }
    return null
  }

  for (const scope of scopes) {
    const top = join(src, scope)
    if (!existsSync(top)) continue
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
      const base = name.replace(/\.tsx?$/, "")
      const text = readFileSync(file, "utf8")
      if (parts.includes("tests")) {
        const i = parts.indexOf("tests")
        const kindDir = parts[i + 1]
        if (!TEST_DIRS.includes(kindDir)) problems.push(`${path}: tests live in tests/{${TEST_DIRS.join(",")}}/`)
        else if (/\.(test|spec)\.tsx?$/.test(name)) {
          if (kindDir === "fixtures" || kindDir === "mocks")
            problems.push(`${path}: a test file is not a fixture or mock`)
          if (kindDir === "unit-test" && !UNIT_KINDS.includes(parts[i + 2] ?? ""))
            problems.push(`${path}: a unit test sits in unit-test/<${UNIT_KINDS.join("|")}>/ (what it tests)`)
        } else if (kindDir !== "fixtures" && kindDir !== "mocks")
          problems.push(`${path}: only fixtures/ and mocks/ hold files that are not tests`)
        continue
      }
      // Placement and names.
      const folder = parts.at(-2) as string
      const kind = KINDS[folder]
      if (name !== "index.ts") {
        if (!kind)
          problems.push(`${path}: only index.ts sits outside a kind folder (${Object.keys(KINDS).join(", ")})`)
        else if (typeof kind.suffix === "string") {
          if (!name.endsWith(`.${kind.suffix}.ts`))
            problems.push(`${path}: files in ${folder}/ are named <topic>.${kind.suffix}.ts`)
          else if (!KEBAB.test(name.slice(0, -`.${kind.suffix}.ts`.length)))
            problems.push(`${path}: the topic is kebab-case`)
        } else if (!kind.suffix.test(base)) problems.push(`${path}: hooks are named useXxx.ts`)
        const suffixed = /\.(constants|types|helpers|schema|service|context|store)\.ts$/.exec(name)
        if (suffixed && SUFFIX_FOLDER[suffixed[1]] !== folder)
          problems.push(`${path}: *.${suffixed[1]}.ts lives in ${SUFFIX_FOLDER[suffixed[1]]}/`)
      } else if (!BARREL.test(text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")))
        problems.push(`${path}: a barrel only re-exports names (export { a } from "./a")`)
      if (name === "index.ts" && /export\s+\*/.test(text)) problems.push(`${path}: \`export *\` is forbidden`)
      if (text.split("\n").length > MAX_LINES) problems.push(`${path}: over ${MAX_LINES} lines, split it by topic`)
      // Imports.
      for (const m of text.matchAll(IMPORT_RE)) {
        const spec = (m[1] ?? m[2]) as string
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
  return problems
}

if (import.meta.main) {
  const problems = checkStructure(process.cwd())
  if (problems.length) {
    console.error(`Structure check failed (${problems.length}):\n- ${problems.join("\n- ")}`)
    process.exit(1)
  }
  console.log(`Structure check passed: ${SCOPES.join(", ")}.`)
}
