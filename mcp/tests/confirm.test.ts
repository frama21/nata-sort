import "../../src/test/node-env.ts"
import { describe, expect, it } from "bun:test"

import { confirm, type Elicitor } from "../confirm.ts"

const fake = (
  caps: unknown,
  answer: () => Promise<{ action: "accept" | "decline" | "cancel"; content?: Record<string, unknown> }>
): Elicitor => ({
  getClientCapabilities: () => caps as { elicitation?: unknown } | undefined,
  elicitInput: answer
})

describe("confirm", () => {
  it("passes when the user accepts", async () => {
    await expect(
      confirm(
        fake({ elicitation: {} }, async () => ({ action: "accept", content: { confirm: true } })),
        "Move 3 photos to Good?"
      )
    ).resolves.toBeUndefined()
  })
  it("passes when accepted without content", async () => {
    await expect(
      confirm(
        fake({ elicitation: {} }, async () => ({ action: "accept" })),
        "x"
      )
    ).resolves.toBeUndefined()
  })
  it.each(["decline", "cancel"] as const)("is DENIED on %s", async action => {
    await expect(
      confirm(
        fake({ elicitation: {} }, async () => ({ action })),
        "x"
      )
    ).rejects.toMatchObject({ code: "DENIED" })
  })
  it("is DENIED when the box is accepted but unticked", async () => {
    await expect(
      confirm(
        fake({ elicitation: {} }, async () => ({ action: "accept", content: { confirm: false } })),
        "x"
      )
    ).rejects.toMatchObject({ code: "DENIED" })
  })
  it("is DENIED without elicitation support and never asks", async () => {
    let asked = false
    const e = fake({}, async () => ((asked = true), { action: "accept" as const }))
    await expect(confirm(e, "x")).rejects.toMatchObject({ code: "DENIED" })
    await expect(
      confirm(
        fake(undefined, async () => ({ action: "accept" })),
        "x"
      )
    ).rejects.toMatchObject({ code: "DENIED" })
    expect(asked).toBe(false)
  })
  it("is DENIED when asking throws", async () => {
    await expect(
      confirm(
        fake({ elicitation: {} }, async () => Promise.reject(new Error("no"))),
        "x"
      )
    ).rejects.toMatchObject({ code: "DENIED" })
  })
})
