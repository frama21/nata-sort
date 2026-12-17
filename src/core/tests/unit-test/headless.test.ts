import "@/test/node-env"
import { describe, expect, it } from "bun:test"
import { readdirSync } from "node:fs"
import { join, resolve } from "node:path"

// The engine must load in a process with no browser: no document, no window, no React.
const CORE = resolve(import.meta.dir, "../../..", "core")
const doors = readdirSync(CORE, { withFileTypes: true })
  .filter(d => d.isDirectory() && d.name !== "tests")
  .map(d => d.name)

describe("headless engine", () => {
  it("runs without a DOM", () => {
    expect(typeof document).toBe("undefined")
    expect(typeof window).toBe("undefined")
  })

  for (const door of doors) {
    it(`the door "${door}" loads in plain Node`, async () => {
      const mod = await import(join(CORE, door, "index.ts"))
      expect(Object.keys(mod).length).toBeGreaterThan(0)
    })
  }
})
