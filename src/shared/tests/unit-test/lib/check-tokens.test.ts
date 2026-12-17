import { describe, expect, it } from "bun:test"

import { countLiterals, EXCLUDED, regressions } from "../../../../../scripts/check-tokens.ts"

describe("token guard", () => {
  it("counts colour literals and ignores token classes and anchors", () => {
    expect(countLiterals('className="bg-accent text-foreground"')).toBe(0)
    expect(countLiterals('style={{ color: "#ff0000", background: "rgb(0 0 0 / .3)", x: "oklch(0.5 0 0)" }}')).toBe(
      3
    )
    expect(countLiterals('href="#main" id="#top"')).toBe(0)
  })

  it("fails a file that grows past its baseline or a new file with literals", () => {
    expect(regressions({ "a.tsx": 2 }, { "a.tsx": 2 })).toEqual([])
    expect(regressions({ "a.tsx": 3, "b.tsx": 1 }, { "a.tsx": 2 })).toHaveLength(2)
  })

  it("skips the token files and tests", () => {
    expect(EXCLUDED.some(re => re.test("src/app/styles/tokens.css"))).toBe(true)
    expect(EXCLUDED.some(re => re.test("src/x/tests/unit-test/a.test.ts"))).toBe(true)
    expect(EXCLUDED.some(re => re.test("src/x/Button.tsx"))).toBe(false)
  })
})
