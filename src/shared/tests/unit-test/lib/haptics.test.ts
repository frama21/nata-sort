import { afterEach, describe, expect, it, vi } from "bun:test"

import { haptic } from "@/shared/lib/haptics"

// "Reduce motion" is an app setting: data-reduce-motion on <html> (set by ThemeProvider / theme-init.ts).
const setReducedMotion = (reduce: boolean) => {
  if (reduce) document.documentElement.setAttribute("data-reduce-motion", "true")
  else document.documentElement.removeAttribute("data-reduce-motion")
}

describe("haptic", () => {
  afterEach(() => {
    setReducedMotion(false)
    Reflect.deleteProperty(navigator, "vibrate")
  })

  it("does nothing where vibration is unsupported", () => {
    setReducedMotion(false)
    expect(() => haptic("success")).not.toThrow()
  })

  it("vibrates briefly on success and in a pattern on error", () => {
    setReducedMotion(false)
    const vibrate = vi.fn()
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true })
    haptic("success")
    haptic("error")
    expect(vibrate).toHaveBeenNthCalledWith(1, 12)
    expect(vibrate).toHaveBeenNthCalledWith(2, [30, 40, 30])
  })

  it("stays silent when Reduce motion is on in Settings", () => {
    setReducedMotion(true)
    const vibrate = vi.fn()
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true })
    haptic("success")
    expect(vibrate).not.toHaveBeenCalled()
  })
})
