import "@/test/node-env"
import { describe, expect, it } from "bun:test"

import type { PhotoFile } from "@/core/project"
import { UNKNOWN_ERROR } from "../../../constants"
import { errorMessage, initialState, pathOf } from "../../../helpers"

describe("session helpers", () => {
  it("takes the message of an Error and a fixed text for anything else", () => {
    expect(errorMessage(new Error("disk on fire"))).toBe("disk on fire")
    expect(errorMessage("not an error")).toBe(UNKNOWN_ERROR)
  })

  it("gives a photo a path of its own only when a cut moved it", () => {
    const photo = { key: "a.jpg", name: "a.jpg" } as PhotoFile
    expect(pathOf({ ...initialState(), movedPaths: { "a.jpg": "Keep/a.jpg" } }, photo)).toBe("Keep/a.jpg")
    expect(pathOf(initialState(), photo)).toBe("a.jpg")
  })

  it("makes a fresh state each time, so two sessions never share a map", () => {
    expect(initialState().selectedKeys).not.toBe(initialState().selectedKeys)
    expect(initialState().moveMode).toBe("copy")
  })
})
