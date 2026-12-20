import "@/test/node-env"
import { describe, expect, it } from "bun:test"

import { CoreError } from "@/core/ports"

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
