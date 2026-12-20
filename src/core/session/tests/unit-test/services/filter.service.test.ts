import "@/test/node-env"
import { beforeEach, describe, expect, it } from "bun:test"

import { configureCore, memoryKeyValue, resetCore, type KeyValuePort } from "@/core/ports"
import { NO_FILTER } from "../../../constants"
import { loadFilter, saveFilter } from "../../../services"
import type { CatalogFilter } from "../../../types"

const f = (patch: Partial<CatalogFilter>): CatalogFilter => ({ ...NO_FILTER, ...patch })

describe("saved filter", () => {
  let store: KeyValuePort & { size: () => number }
  beforeEach(() => {
    resetCore()
    const inner = memoryKeyValue()
    const keys = new Set<string>()
    store = {
      getItem: k => inner.getItem(k),
      setItem: (k, v) => {
        keys.add(k)
        inner.setItem(k, v)
      },
      removeItem: k => {
        keys.delete(k)
        inner.removeItem(k)
      },
      size: () => keys.size
    }
    configureCore({ keyValue: store })
  })

  it("is kept per project and gone when no chip is on", () => {
    saveFilter("p1", f({ rating: 4, labels: ["blue"], unsorted: true }))
    expect(loadFilter("p1")).toEqual(f({ rating: 4, labels: ["blue"], unsorted: true }))
    expect(loadFilter("p2")).toEqual(NO_FILTER)
    saveFilter("p1", NO_FILTER)
    expect(store.size()).toBe(0)
  })

  it("keeps the chosen folders, and drops what is not a short text", () => {
    saveFilter("p1", f({ folders: ["a", "b"] }))
    expect(loadFilter("p1").folders).toEqual(["a", "b"])
    store.setItem("nata.filter.p1", JSON.stringify({ folders: ["a", 3, "x".repeat(101), null] }))
    expect(loadFilter("p1").folders).toEqual(["a"])
    store.setItem("nata.filter.p1", JSON.stringify({ folders: "a" }))
    expect(loadFilter("p1").folders).toEqual([])
  })

  it("keeps custom and drops unknown labels", () => {
    saveFilter("p1", f({ labels: ["custom", "red"] }))
    expect(loadFilter("p1").labels).toEqual(["red", "custom"])
    store.setItem("nata.filter.p1", JSON.stringify({ labels: ["#14b8a6", "none", "custom", 3] }))
    expect(loadFilter("p1").labels).toEqual(["custom"])
  })

  it("ignores damaged data", () => {
    store.setItem("nata.filter.p1", JSON.stringify({ rating: 99, labels: ["x", "red"], flag: "zzz", unsorted: 1 }))
    expect(loadFilter("p1")).toEqual(f({ labels: ["red"] }))
    store.setItem("nata.filter.p1", "{bad")
    expect(loadFilter("p1")).toEqual(NO_FILTER)
  })

  it("does not fail when the platform blocks storage", () => {
    const blocked = () => {
      throw new Error("blocked")
    }
    configureCore({ keyValue: { getItem: blocked, setItem: blocked, removeItem: blocked } })
    expect(() => saveFilter("p1", f({ rating: 2 }))).not.toThrow()
    expect(loadFilter("p1")).toEqual(NO_FILTER)
  })
})
