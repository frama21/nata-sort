import { describe, expect, it } from "bun:test"

import { isDisposable } from "../../video-packets"

const annexB = (...types: number[]) => new Uint8Array(types.flatMap(type => [0, 0, 1, type, 9, 9]))
const lengths = (...types: number[]) => new Uint8Array(types.flatMap(type => [0, 0, 0, 2, type, 9]))

describe("isDisposable", () => {
  it.each([
    ["a non-reference slice after the delimiter", [0x09, 0x01], true],
    ["a reference slice", [0x41], false],
    ["a second field that is a reference", [0x01, 0x41], false],
    ["no slice at all", [0x67], false]
  ])("reads %s", (_, types, expected) => {
    expect(isDisposable(annexB(...types), true)).toBe(expected)
    expect(isDisposable(lengths(...types), false)).toBe(expected)
  })

  it("copes with a length that leads out of the packet, and with a cut one", () => {
    expect(isDisposable(new Uint8Array([0, 0, 0, 50, 1]), false)).toBe(true)
    expect(isDisposable(new Uint8Array([0, 0, 0, 9]), false)).toBe(false)
  })
})
