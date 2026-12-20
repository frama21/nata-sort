import "../../src/test/node-env.ts"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "bun:test"

import { parseServerMessage, parseTabMessage } from "../../design-system/lib/mcp-bridge.ts"

// The contract is the design system's fixture set, read in place so it cannot drift. The server parses the tab's
// messages and the tab parses the server's; both use these functions, so one run covers both sides.
const DIR = join(process.cwd(), "design-system/lib/mcp-bridge-fixtures")
const read = (file: string): unknown => JSON.parse(readFileSync(join(DIR, file), "utf8"))
const cases = read("cases.json") as {
  file: string
  side: "tab" | "server"
  expect: "valid" | "invalid"
  why: string
}[]

describe("bridge contract (design-system fixtures)", () => {
  it("has fixtures", () => expect(cases.length).toBeGreaterThan(0))
  for (const c of cases) {
    it(`${c.file}: ${c.why}`, () => {
      const parsed = (c.side === "tab" ? parseTabMessage : parseServerMessage)(read(c.file))
      expect(parsed !== null).toBe(c.expect === "valid")
    })
  }
  it("never throws on junk", () => {
    for (const junk of [null, undefined, 1, "x", [], {}, { type: "hello" }, { type: "call" }])
      expect(() => [parseTabMessage(junk), parseServerMessage(junk)]).not.toThrow()
  })
})
