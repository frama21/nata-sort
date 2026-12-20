import { describe, expect, it } from "bun:test"

import { FROM_WELCOME, cameFromWelcome } from "@/shared/lib/route-state"

describe("route state", () => {
  it("recognises the hand-over from the start screen", () => {
    expect(cameFromWelcome(FROM_WELCOME)).toBe(true)
  })

  it("ignores any other state", () => {
    expect(cameFromWelcome(null)).toBe(false)
    expect(cameFromWelcome(undefined)).toBe(false)
    expect(cameFromWelcome("welcome")).toBe(false)
    expect(cameFromWelcome({})).toBe(false)
    expect(cameFromWelcome({ fromWelcome: "yes" })).toBe(false)
  })
})
