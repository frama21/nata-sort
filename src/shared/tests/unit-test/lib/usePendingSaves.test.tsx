import { act, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it } from "bun:test"

import { beginSave, endSave, resetSaves } from "@/core/project"
import { usePendingSaves } from "@/shared/lib/usePendingSaves"

afterEach(resetSaves)

describe("usePendingSaves", () => {
  it("follows the engine's count of writes in flight", () => {
    beginSave()
    const view = renderHook(() => usePendingSaves())
    expect(view.result.current).toBe(1)
    act(() => beginSave())
    expect(view.result.current).toBe(2)
    act(() => {
      endSave()
      endSave()
    })
    expect(view.result.current).toBe(0)
  })

  it("stops listening when the component goes away", () => {
    const view = renderHook(() => usePendingSaves())
    view.unmount()
    expect(() => beginSave()).not.toThrow()
  })
})
