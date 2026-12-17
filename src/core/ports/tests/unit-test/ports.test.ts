import "@/test/node-env"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"

import { CoreError, configureCore, coreConfig, memoryKeyValue, notify, resetCore, type Notice } from "@/core/ports"

// The test preload hands the engine the browser's ports; these tests want the defaults.
beforeEach(resetCore)
afterEach(resetCore)

describe("configureCore", () => {
  it("starts with no notices, English and memory storage", () => {
    expect(coreConfig().locale()).toBe("en")
    expect(coreConfig().recents).toBeNull()
    expect(coreConfig().decoder).toBeNull()
    expect(coreConfig().appVersion).toBe("0.0.0")
    expect(() => notify({ kind: "info", code: "toast.x", icon: "db" })).not.toThrow()
    coreConfig().keyValue.setItem("a", "1")
    expect(coreConfig().keyValue.getItem("a")).toBe("1")
    expect(coreConfig().keyValue.getItem("missing")).toBeNull()
  })

  it("replaces only what it is given and sends notices to the app", () => {
    const seen: Notice[] = []
    configureCore({ notify: n => seen.push(n) })
    configureCore({ locale: () => "id", appVersion: "1.2.3" })
    notify({ kind: "error", code: "toast.dbFailed", params: { n: 2 }, icon: "db" })
    notify({ kind: "clear" })
    expect(seen).toEqual([
      { kind: "error", code: "toast.dbFailed", params: { n: 2 }, icon: "db" },
      { kind: "clear" }
    ])
    expect(coreConfig().locale()).toBe("id")
    expect(coreConfig().appVersion).toBe("1.2.3")
  })

  it("resetCore puts the defaults back", () => {
    configureCore({ locale: () => "id", appVersion: "1.2.3" })
    resetCore()
    expect(coreConfig().locale()).toBe("en")
    expect(coreConfig().appVersion).toBe("0.0.0")
  })
})

describe("memoryKeyValue", () => {
  it("keeps separate stores apart", () => {
    const a = memoryKeyValue()
    const b = memoryKeyValue()
    a.setItem("k", "v")
    expect(b.getItem("k")).toBeNull()
  })
})

describe("CoreError", () => {
  it("carries a code and the values for its text, and is an Error", () => {
    const e = new CoreError("toast.recentPermissionDenied", { name: "Trip" })
    expect(e).toBeInstanceOf(Error)
    expect(e.name).toBe("CoreError")
    expect(e.code).toBe("toast.recentPermissionDenied")
    expect(e.message).toBe("toast.recentPermissionDenied")
    expect(e.params).toEqual({ name: "Trip" })
    expect(new CoreError("x").params).toBeUndefined()
  })
})
