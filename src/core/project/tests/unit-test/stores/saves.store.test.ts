import "@/test/node-env"
import { afterEach, describe, expect, it } from "bun:test"

import { beginSave, endSave, onSavesChange, pendingSaves, resetSaves } from "../../../stores/saves.store"

afterEach(resetSaves)

describe("saves in flight", () => {
  it("counts begins and ends, never below zero, and tells listeners", () => {
    const seen: number[] = []
    const stop = onSavesChange(n => seen.push(n))
    beginSave()
    beginSave()
    endSave()
    endSave()
    endSave()
    expect(seen).toEqual([1, 2, 1, 0, 0])
    expect(pendingSaves()).toBe(0)
    stop()
    beginSave()
    expect(seen).toHaveLength(5)
    expect(pendingSaves()).toBe(1)
  })
})
