// The structure rules of one feature module under `src/features` (see check-structure.ts).
import { readdirSync, readFileSync, type Dirent } from "node:fs"
import { basename, dirname, join, relative, sep } from "node:path"
import { importSpecs } from "./source-scan"
import {
  barrelProblems,
  COMPONENT_DIRS,
  FEATURE_LAYERS,
  isSource,
  KINDS,
  lineCount,
  MAX_LINES,
  MAX_PAGE_LINES,
  MODULE_DIRS,
  MODULE_FILES,
  nameProblems,
  PASCAL,
  PURE_FOLDERS,
  resolveImport,
  testProblems,
  UI_PACKAGES,
  walk,
  type Ctx
} from "./structure-rules"

const COMPONENT_FILE = /^[A-Z][A-Za-z0-9]*\.tsx$/
const PAGE_FILE = /^[A-Z][A-Za-z0-9]*Page\.tsx$/

/** A module and the folders and files it may hold, per kind of unit (the module root or a component folder). */
interface UnitRules {
  dirs: string[]
  files: string[]
  where: string
}
const unitRules = (dir: string, unit: "module" | "component"): UnitRules =>
  unit === "module"
    ? { dirs: MODULE_DIRS, files: MODULE_FILES, where: "module root" }
    : { dirs: COMPONENT_DIRS, files: [`${basename(dir)}.tsx`, "index.ts"], where: "component folder" }

/** What a feature file's import checks need to know about the file and its module. */
interface FileInfo {
  module: string
  fname: string
  path: string
  /** The layer folder the file sits in (`helpers`, `components`, ...), or undefined. */
  own: string | undefined
}

// The problems of an empty kind folder and of a kind folder without a barrel (a page folder has no barrel).
const folderShapeProblems = (path: string, entries: Dirent[]): string[] => {
  const out: string[] = []
  if (!entries.some(e => e.name !== "index.ts"))
    out.push(`${path}: an empty folder, create it only when it has content`)
  if (!entries.some(e => e.name === "index.ts")) out.push(`${path}: every folder has an index.ts barrel`)
  return out
}

// The problem of a file inside a kind folder of a module, if any.
const fileEntryProblem = (p: string, kind: string, name: string): string | undefined => {
  if (name === "index.ts" && kind !== "pages") return undefined
  if (kind === "components")
    return COMPONENT_FILE.test(name)
      ? undefined
      : `${p}: a plain component is a PascalCase Name.tsx (its hooks, types and constants live in module folders)`
  if (kind === "pages")
    return PAGE_FILE.test(name) ? undefined : `${p}: pages are named NamePage.tsx and have no barrel`
  return KINDS[kind] ? undefined : `${p}: unexpected file`
}

// Placement of the folders and files of a kind folder (`constants/`, `components/`, `pages/`, ...).
const walkFolder = (ctx: Ctx, dir: string, kind: string) => {
  const entries = readdirSync(dir, { withFileTypes: true })
  if (kind !== "pages") ctx.problems.push(...folderShapeProblems(ctx.rel(dir), entries))
  for (const e of entries) {
    const full = join(dir, e.name)
    if (!e.isDirectory()) {
      const message = fileEntryProblem(ctx.rel(full), kind, e.name)
      if (message) ctx.problems.push(message)
    } else if (kind !== "components")
      ctx.problems.push(`${ctx.rel(full)}: ${kind}/ is flat, subfolders are not allowed`)
    else if (!PASCAL.test(e.name)) ctx.problems.push(`${ctx.rel(full)}: a component folder is named PascalCase`)
    else walkUnit(ctx, full, "component")
  }
}

// Placement of one entry of a unit: allowed by name, then walked when it is a folder with content to check.
const walkUnitEntry = (ctx: Ctx, dir: string, e: Dirent, rules: UnitRules) => {
  const full = join(dir, e.name)
  const allowed = e.isDirectory() ? rules.dirs : rules.files
  if (!allowed.includes(e.name)) {
    ctx.problems.push(`${ctx.rel(full)}: not allowed in a ${rules.where} (${allowed.join(", ")})`)
    return
  }
  if (!e.isDirectory() || e.name === "tests") return
  if (e.name === "locales")
    for (const f of walk(full).filter(f => !f.endsWith(".json")))
      ctx.problems.push(`${ctx.rel(f)}: locales/ holds only json files`)
  else walkFolder(ctx, full, e.name)
}

// Placement for the module root or a component folder (a mini-module): its folders, files and barrel.
const walkUnit = (ctx: Ctx, dir: string, unit: "module" | "component") => {
  const rules = unitRules(dir, unit)
  const entries = readdirSync(dir, { withFileTypes: true })
  for (const e of entries) walkUnitEntry(ctx, dir, e, rules)
  if (!entries.some(e => e.name === "index.ts"))
    ctx.problems.push(`${ctx.rel(dir)}: every folder has an index.ts barrel`)
  if (unit === "component" && !entries.some(e => e.name === `${basename(dir)}.tsx`))
    ctx.problems.push(`${ctx.rel(dir)}: a component folder holds ${basename(dir)}.tsx`)
}

// The problems of a component folder's index: it exports only the component and its props type.
const componentIndexProblems = (path: string, parts: string[], text: string): string[] => {
  const unitName = parts.at(-2) as string
  if (!parts.includes("components") || !PASCAL.test(unitName)) return []
  return [...text.matchAll(/from\s+"([^"]+)"/g)]
    .filter(m => m[1] !== `./${unitName}` && m[1] !== "./types")
    .map(() => `${path}: the index of a component exports only the component and its props type`)
}

// The layer folder a file sits in, below the module root.
const layerOf = (mod: string, file: string) =>
  relative(mod, file)
    .split(sep)
    .slice(0, -1)
    .findLast(s => Object.hasOwn(FEATURE_LAYERS, s))

// The problems of an import of another module, an engine or the app: null when the import is not one of those.
const externalProblems = (info: FileInfo, spec: string): string[] | null => {
  const { path, module } = info
  const other = /^@\/features\/([^/]+)(\/.*)?$/.exec(spec)
  if (other) {
    if (other[1] === module) return [`${path}: import inside the module with relative paths, not "${spec}"`]
    if (other[2]) return [`${path}: deep import "${spec}": use the public index "@/features/${other[1]}"`]
    return []
  }
  if (spec.startsWith("@/core/") && !/^@\/core\/[^/]+$/.test(spec))
    return [`${path}: deep import "${spec}": use the door of the engine "@/core/<engine>"`]
  return null
}

// The problems of a relative import inside the module: it stays in the module, goes through barrels, points down.
const localProblems = (ctx: Ctx, mod: string, file: string, info: FileInfo, spec: string): string[] => {
  const hit = resolveImport(ctx, file, spec)
  const { path, own } = info
  if (!hit || spec.startsWith("@/")) return []
  if (!hit.target.startsWith(mod + sep))
    return [`${path}: import "${spec}" leaves the module: use "@/features/<module>" or "@/shared/..."`]
  const out: string[] = []
  const sameDir = dirname(hit.target) === dirname(file)
  const route = info.fname === "routes.ts" && /^\.\/pages\/[^/]+$/.test(spec)
  if (!hit.isDir && !sameDir && !route)
    out.push(`${path}: deep import "${spec}": import another folder through its barrel`)
  if (hit.isDir && sameDir) out.push(`${path}: import siblings directly, not through their own barrel "${spec}"`)
  const to = layerOf(mod, hit.target)
  if (own && to && FEATURE_LAYERS[to] > FEATURE_LAYERS[own])
    out.push(`${path}: layer ${own} must not import ${to} ("${spec}")`)
  return out
}

// The problems of one import of a feature file.
const importProblems = (
  ctx: Ctx,
  mod: string,
  file: string,
  info: FileInfo,
  spec: string,
  typeOnly: boolean
): string[] => {
  const { path, own } = info
  const out: string[] = []
  if (UI_PACKAGES.test(spec) && own && PURE_FOLDERS.has(own) && !(own === "types" && typeOnly))
    out.push(`${path}: ${own}/ must not import "${spec}" (no React, router, i18n or zustand in this layer)`)
  if (spec === "@/app" || spec.startsWith("@/app/"))
    out.push(`${path}: a feature must not import "${spec}" (app sits above features)`)
  return [...out, ...(externalProblems(info, spec) ?? localProblems(ctx, mod, file, info, spec))]
}

// The problems of one source file of a module: tests, names, barrel, size and imports.
const fileProblems = (ctx: Ctx, mod: string, file: string): string[] => {
  const path = ctx.rel(file)
  const parts = path.split("/")
  if (parts.includes("tests")) return testProblems(path, parts, true)
  const text = readFileSync(file, "utf8")
  const fname = parts.at(-1) as string
  const own = layerOf(mod, file)
  const info: FileInfo = { module: basename(mod), fname, path, own }
  const out =
    fname === "index.ts"
      ? [...barrelProblems(path, text), ...componentIndexProblems(path, parts, text)]
      : nameProblems(path, parts.at(-2) as string, fname)
  const max = own === "pages" ? MAX_PAGE_LINES : MAX_LINES
  if (lineCount(text) > max) out.push(`${path}: over ${max} lines, split it by topic`)
  for (const { spec, typeOnly } of importSpecs(text))
    out.push(...importProblems(ctx, mod, file, info, spec, typeOnly))
  return out
}

/**
 * One feature module: the placement of folders and files (walking from the module root and into component folders),
 * then the per-file rules (barrel content, size, imports, layers, tests).
 * @param ctx - The check context.
 * @param mod - Absolute path of `src/features/<module>`.
 */
export const checkFeature = (ctx: Ctx, mod: string) => {
  walkUnit(ctx, mod, "module")
  for (const file of walk(mod).filter(isSource)) ctx.problems.push(...fileProblems(ctx, mod, file))
}
