import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "bun:test"

import {
  contrastRatio,
  hexToHsv,
  hexToRgb,
  hsvToHex,
  isHexColor,
  luminance,
  parseHex,
  readableOn,
  rgbToHex,
  type HexColor
} from "@/core/project"

// The contract is the design system's fixture set, read in place so it cannot drift.
const c = JSON.parse(readFileSync(join(process.cwd(), "design-system/lib/color-fixtures/cases.json"), "utf8")) as {
  parse: { in: string; out: string | null; why: string }[]
  canonical: { in: unknown; ok: boolean }[]
  hsv: { hex: HexColor; h: number; s: number; v: number; tol?: number }[]
  roundtrip: HexColor[]
  contrast: { a: HexColor; b: HexColor; ratio: number; tol?: number }[]
  readableOn: { hex: HexColor; out: string }[]
}

describe("color contract (design-system fixtures)", () => {
  for (const x of c.parse)
    it(`parseHex ${JSON.stringify(x.in)}: ${x.why}`, () => expect(parseHex(x.in)).toBe(x.out as HexColor | null))
  for (const x of c.canonical) it(`isHexColor ${JSON.stringify(x.in)}`, () => expect(isHexColor(x.in)).toBe(x.ok))
  for (const x of c.hsv)
    it(`hexToHsv ${x.hex}`, () => {
      const g = hexToHsv(x.hex)
      const tol = x.tol ?? 0
      expect(Math.abs(g.h - x.h)).toBeLessThanOrEqual(tol ? 0.5 : 0)
      expect(Math.abs(g.s - x.s)).toBeLessThanOrEqual(tol)
      expect(Math.abs(g.v - x.v)).toBeLessThanOrEqual(tol)
    })
  for (const hex of c.roundtrip) it(`roundtrip ${hex}`, () => expect(hsvToHex(hexToHsv(hex))).toBe(hex))
  for (const x of c.contrast)
    it(`contrast ${x.a} ${x.b}`, () =>
      expect(Math.abs(contrastRatio(x.a, x.b) - x.ratio)).toBeLessThanOrEqual(x.tol ?? 0.001))
  for (const x of c.readableOn) it(`readableOn ${x.hex}`, () => expect(readableOn(x.hex)).toBe(x.out as never))
})

describe("color helpers", () => {
  it("converts between hex and rgb, clamping and rounding", () => {
    expect(hexToRgb("#0a141e")).toEqual({ r: 10, g: 20, b: 30 })
    expect(rgbToHex({ r: 10, g: 20, b: 30 })).toBe("#0a141e")
    expect(rgbToHex({ r: -5, g: 300, b: 127.6 })).toBe("#00ff80")
  })

  it("covers every hue sector of hsv to hex, and wraps hue", () => {
    const at = (h: number) => hsvToHex({ h, s: 1, v: 1 })
    expect([0, 60, 120, 180, 240, 300].map(at)).toEqual([
      "#ff0000",
      "#ffff00",
      "#00ff00",
      "#00ffff",
      "#0000ff",
      "#ff00ff"
    ])
    expect(at(360)).toBe("#ff0000")
    expect(at(-60)).toBe("#ff00ff")
  })

  it("finds the hue for each dominant channel", () => {
    expect(hexToHsv("#ff0000").h).toBe(0)
    expect(hexToHsv("#00ff00").h).toBe(120)
    expect(hexToHsv("#0000ff").h).toBe(240)
    expect(hexToHsv("#ff00ff").h).toBe(300)
  })

  it("gives luminance 0 for black and 1 for white, and a dark/light split for readableOn", () => {
    expect(luminance("#000000")).toBe(0)
    expect(luminance("#ffffff")).toBeCloseTo(1, 5)
    expect(readableOn("#ffff00")).toBe("#000000")
    expect(readableOn("#102030")).toBe("#ffffff")
  })
})
