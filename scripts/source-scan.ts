// Text scanning shared by the repository checks (check-structure, check-architecture): import specifiers and barrel
// content, found without regular expressions that backtrack on long input.

/** One module specifier found in a source file. */
export interface ImportSpec {
  spec: string
  /** True for `import type ...` and `export type ...`: it leaves no runtime import. */
  typeOnly: boolean
}

// A statement starts at the beginning of a line; its tail runs to the first quote or `;`.
const STATEMENT_START = /^[ \t]*(?:import|export)\s/gm
const STATEMENT_TAIL = /([^"';]*)["']([^"']+)["']/y
const DYNAMIC_IMPORT = /import\(\s*["']([^"']+)["']\s*\)/g
const TYPE_KEYWORD = /^\s*type\s+(?!from\s)/
const EXPORT_FROM = /export\s+(?:type\s+)?\{[^}]*\}\s+from\s+"[^"]+"\s*;?/g

// True when the text before the quote ends with the `from` keyword and a space (`import { a } from "x"`).
const endsWithFrom = (head: string): boolean => {
  const trimmed = head.trimEnd()
  return trimmed !== head && /\sfrom$/.test(trimmed)
}

/**
 * The module specifiers of a file, in file order: static `import`/`export ... from`, bare `import "x"` and `import("x")`.
 * @param text - The source text.
 * @returns One entry per specifier.
 */
export const importSpecs = (text: string): ImportSpec[] => {
  const found: (ImportSpec & { index: number })[] = []
  for (const m of text.matchAll(STATEMENT_START)) {
    STATEMENT_TAIL.lastIndex = m.index + m[0].length
    const tail = STATEMENT_TAIL.exec(text)
    if (tail && (tail[1].trim() === "" || endsWithFrom(tail[1])))
      found.push({ index: m.index, spec: tail[2], typeOnly: TYPE_KEYWORD.test(tail[1]) })
  }
  for (const m of text.matchAll(DYNAMIC_IMPORT)) found.push({ index: m.index, spec: m[1], typeOnly: false })
  return found.toSorted((a, b) => a.index - b.index).map(({ spec, typeOnly }) => ({ spec, typeOnly }))
}

/**
 * The text without `/* *\/` and `//` comments (an unterminated block comment is kept as it is).
 * @param text - The source text.
 * @returns The text with the comments cut out.
 */
export const stripComments = (text: string): string => {
  let out = ""
  let i = 0
  while (i < text.length) {
    if (text.startsWith("/*", i)) {
      const end = text.indexOf("*/", i + 2)
      if (end < 0) return out + text.slice(i)
      i = end + 2
    } else if (text.startsWith("//", i)) {
      const end = text.indexOf("\n", i)
      i = end < 0 ? text.length : end
    } else out += text[i++]
  }
  return out
}

/**
 * True when a file holds nothing but `export { a } from "./a"` statements (comments aside).
 * @param text - The source text of an `index.ts`.
 * @returns Whether the file is a barrel.
 */
export const isBarrel = (text: string): boolean => !/\S/.test(stripComments(text).replace(EXPORT_FROM, ""))
