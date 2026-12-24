import { describe, expect, it } from "bun:test"
import { cmykProfile, labToRgb } from "../../tiff-color"
import { cmykIcc } from "./image-fakes"

describe("labToRgb", () => {
  it("gives white, black, grey and a red", () => {
    expect(labToRgb(100, 0, 0)).toEqual([255, 255, 255])
    expect(labToRgb(0, 0, 0)).toEqual([0, 0, 0])
    expect(labToRgb(53.39, 0, 0)).toEqual([128, 128, 128])
    const [red, green, blue] = labToRgb(54.3, 80.8, 69.9)
    expect([red > 250, green < 10, blue < 10]).toEqual([true, true, true])
  })
})

describe("cmykProfile", () => {
  it("reads 16 and 8 bit tables", () => {
    for (const wide of [true, false]) {
      const ink = cmykProfile(cmykIcc(wide))!
      expect(ink(0, 0, 0, 0)).toEqual([255, 255, 255])
      expect(ink(0, 0, 0, 0)).toEqual([255, 255, 255]) // the same colour again is looked up once
      expect(ink(0, 0, 0, 255)).toEqual([0, 0, 0])
      const [half] = ink(0, 0, 0, 128)
      expect(half).toBeGreaterThan(100)
      expect(half).toBeLessThan(130)
    }
  })

  it("is undefined for other or damaged profiles", () => {
    const changed = (at: number, ...bytes: number[]) => {
      const icc = cmykIcc()
      icc.set(bytes, at)
      return cmykProfile(icc)
    }
    expect(cmykProfile(new Uint8Array(10))).toBeUndefined()
    expect(changed(16, 82)).toBeUndefined() // not CMYK
    expect(changed(132, 66)).toBeUndefined() // no A2B0 tag
    expect(changed(144, 120)).toBeUndefined() // another kind of table
    expect(changed(144 + 10, 200)).toBeUndefined() // a grid the profile cannot hold
    expect(changed(144 + 8, 3)).toBeUndefined() // three inputs
  })
})
