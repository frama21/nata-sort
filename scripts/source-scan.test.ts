import { describe, expect, it } from "bun:test"
import { importSpecs, isBarrel, stripComments } from "./source-scan"

describe("source-scan", () => {
  it("finds static, side-effect, multi-line, type-only and dynamic imports in file order", () => {
    const text = [
      'import a from "./a"',
      'import "./side"',
      'import type { T } from "./t"',
      'export { b } from "./b"',
      'export type { U } from "./u"',
      "import {",
      "  c,",
      '} from "./c"',
      'const lazy = () => import("./lazy")',
      'import type from "./type-named"'
    ].join("\n")
    expect(importSpecs(text)).toEqual([
      { spec: "./a", typeOnly: false },
      { spec: "./side", typeOnly: false },
      { spec: "./t", typeOnly: true },
      { spec: "./b", typeOnly: false },
      { spec: "./u", typeOnly: true },
      { spec: "./c", typeOnly: false },
      { spec: "./lazy", typeOnly: false },
      { spec: "./type-named", typeOnly: false }
    ])
  })

  it("ignores exports and statements that are not a module specifier, without swallowing the next import", () => {
    const text = 'export const label = "x"\nexport default "y"\nimport from"z"\nimport b from "./b"\n'
    expect(importSpecs(text)).toEqual([{ spec: "./b", typeOnly: false }])
  })

  it("strips line and block comments and keeps an unterminated block comment", () => {
    expect(stripComments("a // x\nb /* y\nz */ c")).toBe("a \nb  c")
    expect(stripComments("a // tail")).toBe("a ")
    expect(stripComments("a /* open")).toBe("a /* open")
  })

  it("accepts a barrel of re-exports, with comments, and rejects code and `export *`", () => {
    expect(isBarrel('// doors\nexport { a } from "./a"\nexport type { B } from "./b";\n/* c */\n')).toBe(true)
    expect(isBarrel("")).toBe(true)
    expect(isBarrel('export * from "./a"')).toBe(false)
    expect(isBarrel('export const a = 1\nexport { b } from "./b"')).toBe(false)
  })
})
