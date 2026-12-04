// Design-token guard: components must not carry colour literals (hex, rgb(), hsl(), oklch()...). Counts
// literals per file under src/ (tests and the token files excluded) and fails
// when a file gains any or a new file has any. The baseline (scripts/token-literals-baseline.json) is a ratchet: it
// shrinks as WP-2.2…2.7 rebuild the components onto tokens, and `--update` may only lower it.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const HEX = "[0-9a-fA-F]"
const LITERAL = new RegExp(
  [
    String.raw`#${HEX}{6}\b`,
    String.raw`#${HEX}{3}\b(?![\w-])`,
    String.raw`\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(`
  ].join("|"),
  "g"
)

/** Files that legitimately hold colour: the token files, theme-init (it runs before any CSS) and tests. */
export const EXCLUDED = [
  /^tests\//,
  /\/(__tests__|tests)\//,
  /^src\/app\/styles\/(tokens|globals)\.css$/,
  /^src\/app\/theme-init\.ts$/
]

/**
 * Counts colour literals (hex, rgb, hsl, …) in a file.
 * @param text - The file's text.
 * @returns The number of literals.
 */
export function countLiterals(text: string): number {
  return (text.match(LITERAL) ?? []).length
}

/**
 * Files whose count grew past the baseline (or that are new with literals), as readable strings.
 * @param counts - Literal count per file.
 * @param baseline - Allowed count per file.
 * @returns One message per regressed file.
 */
export function regressions(counts: Record<string, number>, baseline: Record<string, number>): string[] {
  return Object.entries(counts)
    .filter(([file, n]) => n > (baseline[file] ?? 0))
    .map(([file, n]) => `${file}: ${n} colour literal(s), baseline ${baseline[file] ?? 0}`)
}

/**
 * Collects every .ts/.tsx/.css file under a directory.
 * @param dir - The directory to walk.
 * @param out - Accumulator for the recursion.
 * @returns The file paths.
 */
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(tsx?|css)$/.test(name)) out.push(p)
  }
  return out
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const counts: Record<string, number> = {}
  for (const file of walk("src")) {
    if (EXCLUDED.some(re => re.test(file))) continue
    const n = countLiterals(readFileSync(file, "utf8"))
    if (n) counts[file] = n
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const path = "scripts/token-literals-baseline.json"
  if (process.argv.includes("--update")) {
    writeFileSync(path, JSON.stringify(counts, null, 2) + "\n")
    console.log(`baseline updated: ${total} literal(s) in ${Object.keys(counts).length} file(s)`)
  } else {
    const baseline = JSON.parse(readFileSync(path, "utf8")) as Record<string, number>
    const bad = regressions(counts, baseline)
    console.log(`colour literals: ${total} in ${Object.keys(counts).length} file(s), ${bad.length} over baseline`)
    if (bad.length) {
      console.error("FAIL use a token from src/app/styles/tokens.css instead\n  " + bad.join("\n  "))
      process.exit(1)
    }
  }
}
