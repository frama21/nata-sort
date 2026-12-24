import { afterEach, describe, expect, it } from "bun:test"

import { getFileFormatInfo } from "@/core/media"
import { coreConfig, resetCore } from "@/core/ports"
import { stubGlobal, unstubAllGlobals } from "@/test/globals"
import { installBrowserPlatform } from "../../browser"

afterEach(() => {
  resetCore()
  unstubAllGlobals()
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

  it("decodes JPEG XL itself only where the browser cannot show it", async () => {
    const jxl = getFileFormatInfo("a.jxl")!
    const before = { ...jxl }
    stubGlobal(
      "ImageDecoder",
      Object.assign(function () {}, { isTypeSupported: async () => true })
    )
    installBrowserPlatform()
    await Promise.resolve()
    expect(jxl).toEqual(before)

    stubGlobal(
      "ImageDecoder",
      Object.assign(function () {}, { isTypeSupported: async () => false })
    )
    installBrowserPlatform()
    await Promise.resolve()
    expect(jxl).toMatchObject({ previewable: false, decoder: "jxl" })
    delete jxl.decoder
    Object.assign(jxl, before)
  })
})
