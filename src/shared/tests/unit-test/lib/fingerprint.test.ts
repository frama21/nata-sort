// @vitest-environment node
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

import { fingerprint, fingerprintOffsets, fullHash } from "@/shared/lib/catalog"

// The contract is the design system's fixture, read in place so it cannot drift.
const { generator, cases } = JSON.parse(
  readFileSync(join(process.cwd(), "design-system/lib/catalog-fixtures/fingerprint-cases.json"), "utf8")
) as {
  generator: string
  cases: { size: number; seed: number; flipByte?: number; fp: string; fullHash: string; why: string }[]
}

// generator: byte[i] = (i*31 + seed*7 + (i >> 8)) & 255; flipByte: that byte is XORed with 1.
const bytesOf = (size: number, seed: number, flipByte?: number) => {
  const b = new Uint8Array(size)
  for (let i = 0; i < size; i++) b[i] = (i * 31 + seed * 7 + (i >> 8)) & 255
  if (flipByte !== undefined) b[flipByte] ^= 1
  return new Blob([b])
}

describe("fingerprint (design-system fixtures)", () => {
  it("uses the documented generator", () => expect(generator).toContain("i*31"))

  for (const c of cases) {
    it(`${c.size} B${c.flipByte !== undefined ? " (one byte flipped)" : ""}: ${c.why}`, async () => {
      const blob = bytesOf(c.size, c.seed, c.flipByte)
      expect(await fingerprint(blob)).toBe(c.fp)
      expect(await fullHash(blob)).toBe(c.fullHash)
    })
  }

  it("places the samples at the start, middle and end, overlapping under 192 KB", () => {
    expect(fingerprintOffsets(500000)).toEqual([0, 217232, 434464])
    expect(fingerprintOffsets(1000)).toEqual([0, 0, 0])
  })
})
