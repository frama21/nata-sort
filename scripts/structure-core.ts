// The structure rules of the engines under `src/core` (see check-structure.ts).
import { readdirSync, readFileSync } from "node:fs"
import { dirname } from "node:path"
import { importSpecs } from "./source-scan"
import {
  barrelProblems,
  dirs,
  isSource,
  KINDS,
  lineCount,
  MAX_LINES,
  nameProblems,
  resolveImport,
  testProblems,
  walk,
  type Ctx,
  type Hit
} from "./structure-rules"

// The nearest kind folder (`helpers`, `types`, ...) above a file, or undefined.
const kindOfPath = (ctx: Ctx, path: string) =>
  ctx
    .rel(path)
    .split("/")
    .slice(0, -1)
    .findLast(s => KINDS[s])

// The kind folder an import lands in: a barrel is its own folder, a file the nearest kind folder above it.
const targetKind = (ctx: Ctx, hit: Hit) => {
  if (!hit.isDir) return kindOfPath(ctx, hit.target)
  const folder = ctx.rel(dirname(hit.target)).split("/").at(-1) as string
  return KINDS[folder] ? folder : undefined
}

// True when an `@/` import reaches into another engine's folder instead of its door.
const insideOtherEngine = (ctx: Ctx, target: string, parts: string[]) => {
  const to = ctx.rel(target).split("/")
  return to.length > 2 && !parts.slice(0, 2).every((p, i) => to[i] === p)
}

// The problems of one import of an engine file.
const importProblems = (ctx: Ctx, file: string, parts: string[], spec: string): string[] => {
  const hit = resolveImport(ctx, file, spec)
  if (!hit) return []
  const path = ctx.rel(file)
  const out: string[] = []
  const alias = spec.startsWith("@/")
  const sameDir = dirname(hit.target) === dirname(file)
  if (spec.startsWith(".") && !isSource(spec))
    out.push(
      `${path}: import "${spec}" needs its explicit .ts extension (or /index.ts for a barrel): \`node mcp/server.ts\` runs core as it is`
    )
  if (!hit.isDir && !sameDir && !alias)
    out.push(`${path}: deep import "${spec}": import another folder through its barrel`)
  if (!hit.isDir && alias && insideOtherEngine(ctx, hit.target, parts))
    out.push(`${path}: deep import "${spec}": use the door of the engine`)
  if (hit.isDir && sameDir) out.push(`${path}: import siblings directly, not through their own barrel "${spec}"`)
  // Layers: the kind folder of each side.
  const from = kindOfPath(ctx, file)
  const to = targetKind(ctx, hit)
  if (from && to && KINDS[to].layer > KINDS[from].layer)
    out.push(`${path}: layer ${from} must not import ${to} ("${spec}")`)
  return out
}

// The placement and name problems of one engine file (an `index.ts` is a barrel, anything else sits in a kind folder).
const placementProblems = (path: string, folder: string, name: string, text: string): string[] => {
  if (name === "index.ts") return barrelProblems(path, text)
  const out = KINDS[folder]
    ? []
    : [`${path}: only index.ts sits outside a kind folder (${Object.keys(KINDS).join(", ")})`]
  return [...out, ...nameProblems(path, folder, name)]
}

// The problems of one source file of an engine.
const fileProblems = (ctx: Ctx, file: string): string[] => {
  const path = ctx.rel(file)
  const parts = path.split("/")
  if (parts.includes("tests")) return testProblems(path, parts, false)
  const text = readFileSync(file, "utf8")
  const out = placementProblems(path, parts.at(-2) as string, parts.at(-1) as string, text)
  if (lineCount(text) > MAX_LINES) out.push(`${path}: over ${MAX_LINES} lines, split it by topic`)
  for (const { spec } of importSpecs(text)) out.push(...importProblems(ctx, file, parts, spec))
  return out
}

// The problems of a folder that holds code but no `index.ts`.
const barrelFolderProblems = (ctx: Ctx, dir: string): string[] => {
  if (ctx.rel(dir).split("/").includes("tests")) return []
  const entries = readdirSync(dir)
  const hasCode = entries.some(isSource) || dirs(dir).length > 0
  return hasCode && !entries.includes("index.ts") ? [`${ctx.rel(dir)}: every folder has an index.ts barrel`] : []
}

/**
 * Checks one folder of engines: a barrel in every folder, then every source file.
 * @param ctx - The check context.
 * @param top - Absolute path of `src/<scope>`.
 */
export const checkCore = (ctx: Ctx, top: string) => {
  for (const dir of dirs(top)) ctx.problems.push(...barrelFolderProblems(ctx, dir))
  for (const file of walk(top).filter(isSource)) ctx.problems.push(...fileProblems(ctx, file))
}
