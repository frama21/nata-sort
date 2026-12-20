/**
 * Lets `bun test` load the app code, which is written for Vite: `import.meta.glob(..., { eager: true })`, `?url`
 * imports and the `import.meta.env` flags (bun 1.4.5 had `?raw`, but no glob and no DEV/PROD/MODE; bun 1.5 reads these Vite spellings itself, so this preload may be dropped later). Preloaded by bunfig.toml before any test file.
 */
import { plugin } from "bun"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

const ROOT = resolve(import.meta.dir, "../..")

// Vite runs the app with DEV on and PROD off under test; keep that so dev-only branches behave the same here.
process.env.DEV = "true"
process.env.PROD = ""
process.env.MODE = "test"

/** Index of the `)` closing the `(` at `open`, skipping string literals. */
function closingParen(src: string, open: number): number {
  let depth = 0
  for (let i = open; i < src.length; i++) {
    const c = src[i]
    if (c === '"' || c === "'" || c === "`") i = src.indexOf(c, i + 1)
    else if (c === "(") depth++
    else if (c === ")" && --depth === 0) return i
  }
  throw new Error("vite-syntax: unbalanced import.meta.glob(")
}

/** Rewrites each eager `import.meta.glob("<pattern>", { eager: true, import?: "<name>" })` into static imports. */
export function expandGlobs(src: string): string {
  const marker = "import.meta.glob"
  /** The next real call: the name followed by `(` or `<`, not one mentioned in a comment. */
  const nextCall = (start: number): number => {
    for (let at = src.indexOf(marker, start); at !== -1; at = src.indexOf(marker, at + 1)) {
      if (/[(<]/.test(src[at + marker.length] ?? "")) return at
    }
    return -1
  }
  let imports = ""
  let out = ""
  let from = 0
  let n = 0
  for (let at = nextCall(0); at !== -1; at = nextCall(from)) {
    let pos = at + marker.length
    if (src[pos] === "<") {
      for (let depth = 0; ; pos++) {
        if (src[pos] === "<") depth++
        else if (src[pos] === ">" && --depth === 0) break
      }
      pos++
    }
    const close = closingParen(src, pos)
    const args = src.slice(pos + 1, close)
    const pattern = /^\s*"([^"]+)"/.exec(args)?.[1]
    if (!pattern?.startsWith("/") || !/eager:\s*true/.test(args)) {
      throw new Error(`vite-syntax: only root-relative eager globs are supported: ${args.slice(0, 80)}`)
    }
    const pick = /import:\s*"([^"]+)"/.exec(args)?.[1]
    const files = [...new Bun.Glob(pattern.slice(1)).scanSync({ cwd: ROOT })].sort()
    const entries = files.map(file => {
      const id = `__glob${n++}`
      imports += `import * as ${id} from ${JSON.stringify(resolve(ROOT, file))};\n`
      return `${JSON.stringify(`/${file}`)}: ${id}${pick ? `.${pick}` : ""}`
    })
    out += src.slice(from, at) + `({ ${entries.join(", ")} })`
    from = close + 1
  }
  return imports + out + src.slice(from)
}

/** The few app files that call `import.meta.glob`; only these go through the rewrite, so coverage maps the rest as is. */
const GLOBBERS = [...new Bun.Glob("src/**/*.{ts,tsx}").scanSync({ cwd: ROOT })]
  .filter(file => /import\.meta\.glob[(<]/.test(readFileSync(resolve(ROOT, file), "utf8")))
  .map(file => resolve(ROOT, file).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))

plugin({
  name: "vite-syntax",
  setup(build) {
    if (GLOBBERS.length > 0) {
      build.onLoad({ filter: new RegExp(`^(${GLOBBERS.join("|")})$`) }, args => ({
        contents: expandGlobs(readFileSync(args.path, "utf8")),
        loader: args.path.endsWith("x") ? "tsx" : "ts"
      }))
    }
    // `?raw` already works in bun; `?url` does not exist outside Vite, and tests never fetch it, so the specifier stands in.
    build.onResolve({ filter: /\?url$/ }, args => ({
      path: args.path.replace(/\?url$/, ""),
      namespace: "vite-url"
    }))
    build.onLoad({ filter: /.*/, namespace: "vite-url" }, args => ({
      contents: `export default ${JSON.stringify(args.path)}`,
      loader: "js"
    }))
  }
})
