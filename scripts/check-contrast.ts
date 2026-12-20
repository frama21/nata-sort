#!/usr/bin/env node
/**
 * Guards the design tokens: recomputes the WCAG 2.2 contrast pairs from
 * src/app/styles/tokens.css and fails on colour literals in components.
 * Run with `bun run check:contrast`.
 */
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"

const css = readFileSync("src/app/styles/tokens.css", "utf8")

type Tokens = Record<string, string>

/**
 * The `--name: #rrggbb` pair of one declaration, or null when it declares something else (a colour-mix, a size, ...).
 * @param declaration - The text between two `;`.
 * @returns Token name (without `--`) and hex colour.
 */
const hexToken = (declaration: string): [string, string][] | null => {
  const start = declaration.indexOf("--")
  const colon = declaration.indexOf(":", start)
  if (start < 0 || colon < 0) return null
  const name = declaration.slice(start + 2, colon)
  const value = declaration.slice(colon + 1).trim()
  return /^[\w-]+$/.test(name) && /^#[0-9a-f]{6}\b/i.test(value) ? [[name, value.slice(0, 7)]] : null
}

/**
 * Hex tokens declared in the block that starts with `selector {`.
 * @param selector - The CSS selector of the block, e.g. `:root`.
 * @returns Token name (without `--`) to hex colour.
 */
const block = (selector: string): Tokens => {
  const start = css.indexOf(`${selector} {`)
  const body = css.slice(start, css.indexOf("}", start))
  return Object.fromEntries(body.split(";").flatMap(declaration => hexToken(declaration) ?? []))
}
const light = block(":root")
const dark = { ...light, ...block(':root[data-theme="dark"]') }

const lin = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => lin(Number.parseInt(hex.slice(i, i + 2), 16)))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

// [foreground, background, minimum ratio]: text 4.5, UI components 3.
const PAIRS: [string, string, number][] = [
  ["fg", "surface-1", 4.5],
  ["fg-muted", "surface-1", 4.5],
  ["fg-muted", "surface-3", 4.5],
  ["fg-subtle", "surface-2", 4.5],
  ["border-strong", "surface-1", 3],
  ["border-strong", "surface-2", 3],
  ["success", "surface-1", 4.5],
  ["warning", "surface-1", 4.5],
  ["danger", "surface-1", 4.5],
  // Delete buttons: white text on the crimson fill.
  ["on-danger-fill", "danger-fill", 4.5],
  // Catalogue label dots are UI, never text.
  ...["red", "yellow", "green", "blue", "purple"].map((c): [string, string, number] => [
    `label-${c}`,
    "surface-1",
    3
  ])
]
// Sort-folder colours are swatches on the panels and the canvas, and the fill of the folder chip, whose
// name is written in on-folder.
for (let i = 1; i <= 8; i++)
  PAIRS.push([`folder-${i}`, "surface-1", 3], [`folder-${i}`, "canvas", 3], ["on-folder", `folder-${i}`, 4.5])
// Each suite accent, so choosing another one in Settings is safe: white text on the fill, and the
// text/line variant on the surfaces. The logo colour itself is for marks and progress, not text.
for (const app of ["nata", "rona", "kala"]) {
  PAIRS.push(
    [`on-${app}-fill`, `${app}-fill`, 4.5],
    [`${app}-accent-strong`, "surface-1", 4.5],
    [`${app}-accent-strong`, "surface-2", 4.5],
    [`${app}-accent-strong`, "canvas", 3]
  )
}

const THEMES: [string, Tokens][] = [
  ["light", light],
  ["dark", dark]
]

let failed = 0
for (const [name, tokens] of THEMES) {
  for (const [fg, bg, min] of PAIRS) {
    if (!tokens[fg] || !tokens[bg]) {
      failed++
      console.error(`FAIL ${name}: token --${!tokens[fg] ? fg : bg} is missing or not a #rrggbb colour`)
      continue
    }
    const r = ratio(tokens[fg], tokens[bg])
    if (r < min) {
      failed++
      console.error(`FAIL ${name}: ${fg} on ${bg} = ${r.toFixed(2)} (needs ${min})`)
    }
  }
}

// --accent-text is a colour-mix (accent-strong 75% + fg 25%), so it is computed here rather than read:
// it is the text colour of tonal, outlined, text and plain buttons on the surface and on the soft tint.
const mixHex = (a: string, b: string, share: number) => {
  const ch = (i: number) =>
    Math.round(
      Number.parseInt(a.slice(i, i + 2), 16) * share + Number.parseInt(b.slice(i, i + 2), 16) * (1 - share)
    )
  return "#" + [1, 3, 5].map(i => ch(i).toString(16).padStart(2, "0")).join("")
}
for (const [name, tokens] of THEMES) {
  for (const app of ["nata", "rona", "kala"]) {
    const text = mixHex(tokens[`${app}-accent-strong`], tokens.fg, 0.75)
    for (const bg of ["surface-1", `${app}-accent-soft`]) {
      const r = ratio(text, tokens[bg])
      if (r < 4.5) {
        failed++
        console.error(`FAIL ${name}: ${app} accent-text on ${bg} = ${r.toFixed(2)} (needs 4.5)`)
      }
    }
  }
}

// Components use tokens only: no hex/rgb/hsl/oklch literals outside tokens.css.
const LITERAL = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(/
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap(f => {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) return f === "tests" || f === "test" ? [] : walk(p)
    // theme-init.ts paints the theme colour before any CSS loads, so it holds the two literals.
    return /\.(tsx?|css)$/.test(f) && f !== "tokens.css" && f !== "theme-init.ts" ? [p] : []
  })
for (const file of walk("src")) {
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (LITERAL.test(line)) {
        failed++
        console.error(`FAIL literal colour ${file}:${i + 1}: ${line.trim()}`)
      }
    })
}

if (failed) process.exit(1)
console.log("Design tokens OK: contrast pairs pass in both themes, no colour literals.")
