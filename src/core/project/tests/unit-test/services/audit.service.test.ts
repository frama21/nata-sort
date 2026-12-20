import "@/test/node-env"
import { afterEach, describe, expect, it, spyOn } from "bun:test"

import { AUDIT_LOG_FILENAME, AUDIT_LOG_MAX_LINES, appendAudit } from "@/core/project"
import type { FolderPort } from "@/core/ports"
import { asHandle, makeDir } from "@/test/catalog-fake-fs"

const entry = (i: number) => ({ at: "t", tool: "set_marks", params: { i }, ok: true, summary: `n${i}` })
const lines = async (dir: ReturnType<typeof makeDir>) =>
  (await dir.files.get(AUDIT_LOG_FILENAME)!.text()).trim().split("\n")

afterEach(() => spyOn(console, "warn").mockRestore())

describe("appendAudit", () => {
  it("writes one JSON line per call, in order", async () => {
    const dir = makeDir()
    await appendAudit(asHandle(dir), { ...entry(1), ok: false, error: "FAILED: x" })
    await appendAudit(asHandle(dir), entry(2))
    expect((await lines(dir)).map(l => JSON.parse(l))).toEqual([
      { ...entry(1), ok: false, error: "FAILED: x" },
      entry(2)
    ])
  })

  it("keeps the last 1,000 lines", async () => {
    const dir = makeDir()
    for (let i = 0; i < AUDIT_LOG_MAX_LINES + 3; i++) await appendAudit(asHandle(dir), entry(i))
    const all = await lines(dir)
    expect(all).toHaveLength(AUDIT_LOG_MAX_LINES)
    expect(JSON.parse(all[0]).summary).toBe("n3")
    expect(JSON.parse(all.at(-1)!).summary).toBe(`n${AUDIT_LOG_MAX_LINES + 2}`)
  })

  it("serializes calls made at once", async () => {
    const dir = makeDir()
    await Promise.all([1, 2, 3, 4].map(i => appendAudit(asHandle(dir), entry(i))))
    expect((await lines(dir)).map(l => JSON.parse(l).summary)).toEqual(["n1", "n2", "n3", "n4"])
  })

  it("never throws when the log cannot be written", async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    const root = { getFileHandle: () => Promise.reject(new Error("read-only")) } as unknown as FolderPort
    await expect(appendAudit(root, entry(1))).resolves.toBeUndefined()
    expect(warn).toHaveBeenCalledTimes(1)
  })
})
