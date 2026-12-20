import { beforeEach, describe, expect, it } from "bun:test"

import { installFakeIndexedDb, type FakeIndexedDb } from "@/test/idb-fake"
import { browserRecents } from "../../recents"

let idb: FakeIndexedDb
beforeEach(() => {
  idb = installFakeIndexedDb()
})

describe("browserRecents (IndexedDB)", () => {
  it("keeps records in the `projects` store and closes each connection", async () => {
    expect(await browserRecents.list()).toEqual([])
    await browserRecents.put({ id: "a" })
    await browserRecents.put({ id: "b" })
    expect([...idb.stores.get("projects")!.keys()]).toEqual(["a", "b"])
    expect((await browserRecents.list()).map(r => r.id)).toEqual(["a", "b"])
    expect(await browserRecents.get("b")).toEqual({ id: "b" })
    expect(await browserRecents.get("missing")).toBeUndefined()
    await browserRecents.delete("a")
    expect((await browserRecents.list()).map(r => r.id)).toEqual(["b"])
    expect(idb.opened).toBe(idb.closed)
  })

  it("rejects when the database cannot be opened", async () => {
    idb.failOpen = new Error("blocked")
    await expect(browserRecents.list()).rejects.toThrow("blocked")
  })

  it("rejects on a failed or aborted transaction and still closes", async () => {
    idb.failTransaction = "error"
    await expect(browserRecents.list()).rejects.toThrow("transaction failed")
    idb.failTransaction = "abort"
    await expect(browserRecents.put({ id: "a" })).rejects.toThrow("transaction aborted")
    expect(idb.opened).toBe(idb.closed)
  })

  it("rejects with an Error even when the request reports none", async () => {
    const request: { onerror?: () => void } = {}
    ;(globalThis as { indexedDB: unknown }).indexedDB = {
      open: () => {
        queueMicrotask(() => request.onerror?.())
        return request
      }
    }
    await expect(browserRecents.list()).rejects.toThrow("IndexedDB request failed")
  })
})
