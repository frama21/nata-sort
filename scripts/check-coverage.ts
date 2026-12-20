// Coverage ratchet: per-area line coverage may not drop below scripts/coverage-baseline.json. Run `bun run test:coverage`
// first (it writes coverage/lcov.info); `--update` rewrites the baseline (raise-only, by review).
import { readFileSync, readdirSync, writeFileSync } from "node:fs"

/** First matching area wins, so order matters (hooks and stores before the folder they sit in). */
export const AREAS: [string, RegExp][] = [
  ["core", /^src\/core\//],
  ["hooks", /(?:\/hooks\/)|(?:\/use[A-Z][A-Za-z]*\.tsx?$)/],
  ["stores", /^src\/shared\/stores\//],
  ["ui", /^src\/.*\.tsx$|^src\/(shared|features)\/[^/]+\/components\//],
  ["shared-lib", /^src\/shared\//],
  ["feature-logic", /^src\/features\//],
  ["app", /^src\/app\//],
  ["mcp", /^mcp\//]
]

/** Per-file line counts. */
export type FileLines = { total: number; covered: number }

/** What coverage leaves out: the entry point, tests and their helpers, type declarations, barrels and type-only modules. */
const EXCLUDED = [
  /^src\/app\/main\.tsx$/,
  /\.test\.tsx?$/,
  /(^|\/)__tests__\//,
  /^(src|mcp)\/.*\/?tests\//,
  /^src\/test\//,
  /\.d\.ts$/,
  /\/index\.ts$/,
  // Type-only modules compile to nothing: bun lists none of their lines, and the never-loaded heuristic would count them.
  /\.types?\.ts$/
]

/**
 * Whether a repo-relative path counts toward coverage: a `src/**\/*.{ts,tsx}` file that is not excluded.
 * @param rel - Path relative to the repo root.
 * @returns True when the file is measured.
 */
export function isCounted(rel: string): boolean {
  return /^(src|mcp)\/.*\.tsx?$/.test(rel) && !EXCLUDED.some(re => re.test(rel))
}

/**
 * Turns an lcov path (absolute or relative) into a repo-relative one.
 * @param file - The `SF:` path.
 * @param root - The repo root.
 * @returns The path without the root or a leading `./`.
 */
const relative = (file: string, root: string): string =>
  (file.startsWith(`${root}/`) ? file.slice(root.length + 1) : file).replace(/^\.\//, "")

/**
 * Parses lcov text into line counts per measured file.
 * @param text - Contents of `coverage/lcov.info`.
 * @param root - The repo root, stripped from absolute paths.
 * @returns `{ "src/...": { total, covered } }`, excluded and non-src files dropped.
 */
export function parseLcov(text: string, root = process.cwd()): Record<string, FileLines> {
  const files: Record<string, FileLines> = {}
  let cur: FileLines | undefined
  for (const line of text.split("\n")) {
    if (line.startsWith("SF:")) {
      const rel = relative(line.slice(3).trim(), root)
      cur = isCounted(rel) ? { total: 0, covered: 0 } : undefined
      if (cur) files[rel] = cur
    } else if (cur && line.startsWith("DA:")) {
      cur.total++
      if (Number(line.slice(3).split(",")[1]) > 0) cur.covered++
    }
  }
  return files
}

/**
 * Approximates the executable line count of a never-loaded file (bun only reports files a test loaded).
 * Counts non-blank lines after dropping comments, imports, `export ... from`, type/interface declaration starts
 * and lines of only closing punctuation. Rough on purpose: it only has to keep unloaded files from being free.
 * @param text - Source text.
 * @returns The estimated executable line count.
 */
export function executableLines(text: string): number {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map(l => l.trim())
    .filter(l => l && !/^(\/\/|import\b|export\b.*\bfrom\b|(export\s+)?(type|interface)\b|[})\]\s;,]+$)/.test(l))
    .length
}

/**
 * Adds every measured source file the lcov lacks as fully uncovered (the v8 provider of other runners does this itself).
 * @param files - Line counts from the lcov.
 * @param sources - Source text per repo-relative path (all `src` and `mcp` files; filtered here).
 * @returns The lcov counts plus `{ total: <estimate>, covered: 0 }` for each missing counted file.
 */
export function withMissing(
  files: Record<string, FileLines>,
  sources: Record<string, string>
): Record<string, FileLines> {
  const all = { ...files }
  for (const [rel, text] of Object.entries(sources))
    if (isCounted(rel) && !(rel in all)) all[rel] = { total: executableLines(text), covered: 0 }
  return all
}

/**
 * Aggregates per-file line counts into line coverage percentages per area.
 * @param files - Line counts per file path.
 * @param root - The repo root, stripped from file paths.
 * @returns Line coverage per area.
 */
export function byArea(files: Record<string, FileLines>, root = process.cwd()): Record<string, number> {
  const acc: Record<string, FileLines> = {}
  for (const [file, s] of Object.entries(files)) {
    const rel = relative(file, root)
    const area = AREAS.find(([, re]) => re.test(rel))?.[0] ?? "other"
    const a = (acc[area] ??= { covered: 0, total: 0 })
    a.covered += s.covered
    a.total += s.total
  }
  return Object.fromEntries(
    Object.entries(acc).map(([k, v]) => [k, Number(((100 * v.covered) / Math.max(1, v.total)).toFixed(1))])
  )
}

/**
 * Areas whose coverage fell more than `slack` points below the baseline.
 * @param current - Coverage per area now.
 * @param baseline - The recorded coverage per area.
 * @param slack - Allowed drop in percentage points.
 * @returns One message per regressed area.
 */
export function regressions(
  current: Record<string, number>,
  baseline: Record<string, number>,
  slack = 0.3
): string[] {
  return Object.entries(baseline)
    .filter(([k, b]) => (current[k] ?? 0) < b - slack)
    .map(([k, b]) => `${k}: ${current[k] ?? 0}% < baseline ${b}%`)
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const sources = Object.fromEntries(
    ["src", "mcp"].flatMap(dir =>
      readdirSync(dir, { recursive: true, encoding: "utf8" })
        .map(f => `${dir}/${f}`)
        .filter(isCounted)
        .map(f => [f, readFileSync(f, "utf8")])
    )
  )
  const cur = byArea(withMissing(parseLcov(readFileSync("coverage/lcov.info", "utf8")), sources))
  if (process.argv.includes("--update")) {
    writeFileSync("scripts/coverage-baseline.json", JSON.stringify(cur, null, 2) + "\n")
    console.log("baseline updated", cur)
  } else {
    const base = JSON.parse(readFileSync("scripts/coverage-baseline.json", "utf8"))
    for (const [k, v] of Object.entries(cur))
      console.log(`coverage ${k.padEnd(14)} ${String(v).padStart(5)}%  (baseline ${base[k] ?? "-"})`)
    const bad = regressions(cur, base)
    if (bad.length) {
      console.error("FAIL coverage regressed:\n  " + bad.join("\n  "))
      process.exit(1)
    }
  }
}
