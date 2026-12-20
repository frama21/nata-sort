import { afterEach, describe, expect, it } from "bun:test"

import { coreConfig, resetCore } from "@/core/ports"
import { installBrowserPlatform } from "../../browser"

afterEach(() => {
  resetCore()
  localStorage.clear()
})

describe("installBrowserPlatform", () => {
  it("hands localStorage to the engine as its key-value port", () => {
    installBrowserPlatform()
    const kv = coreConfig().keyValue
    kv.setItem("k", "v")
    expect(localStorage.getItem("k")).toBe("v")
    expect(kv.getItem("k")).toBe("v")
    kv.removeItem("k")
    expect(localStorage.getItem("k")).toBeNull()
  })
})
