import "@/test/node-env"
import { beforeEach, describe, expect, it, vi } from "bun:test"

import { writeMarks } from "../../marks.service"
import { asHandle, bytes, makeDir } from "@/test/catalog-fake-fs"

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {})
})

describe("writeMarks", () => {
  it("never throws: a catalog that cannot be written gives `failed`", async () => {
    const root = makeDir("proj")
    root.getFileHandle = async () => {
      throw new Error("read-only disk")
    }
    const result = await writeMarks(asHandle(root), [
      { path: "a.jpg", file: bytes(100, 1), marks: { rating: 3, colorLabel: null, flag: null } }
    ])
    expect(result).toBe("failed")
    expect(console.warn).toHaveBeenCalledWith("[Catalog] could not write the marks:", expect.any(Error))
  })
})
