import "@/test/node-env"
import { beforeEach, describe, expect, it } from "bun:test"

import { NO_MARKS, type Marks } from "@/core/project"
import { configureCore, memoryKeyValue, resetCore, type KeyValuePort } from "@/core/ports"
import {
  FILTER_LABELS,
  LABELS,
  NO_FILTER,
  activeFilterCount,
  isFiltering,
  loadFilter,
  matchesFilter,
  saveFilter,
  stepVisible,
  visibleIndices,
  type CatalogFilter
} from "@/core/session"

const photos = ["a", "b", "c", "d"].map(k => ({ key: k, name: k }))
const marks = new Map<string, Marks>([
  ["a", { rating: 5, colorLabel: "red", flag: "pick" }],
  ["b", { rating: 2, colorLabel: "green", flag: "reject" }],
  ["c", { rating: 3, colorLabel: null, flag: null }]
])
const f = (patch: Partial<CatalogFilter>): CatalogFilter => ({ ...NO_FILTER, ...patch })

describe("catalog filter", () => {
  it("counts how many of the four filters are on", () => {
    expect(activeFilterCount(NO_FILTER)).toBe(0)
    expect(
      activeFilterCount({ ...NO_FILTER, rating: 3, unsorted: true, flag: "pick", labels: ["red"], folders: ["x"] })
    ).toBe(5)
  })

  it("no chip on means everything shows", () => {
    expect(isFiltering(NO_FILTER)).toBe(false)
    expect(visibleIndices(photos, NO_FILTER, marks, {})).toEqual([0, 1, 2, 3])
  })

  it("rating is a minimum, labels are any-of, flag has none, unsorted skips sorted photos", () => {
    expect(visibleIndices(photos, f({ rating: 3 }), marks, {})).toEqual([0, 2])
    expect(visibleIndices(photos, f({ labels: ["red", "green"] }), marks, {})).toEqual([0, 1])
    expect(visibleIndices(photos, f({ flag: "pick" }), marks, {})).toEqual([0])
    expect(visibleIndices(photos, f({ flag: "none" }), marks, {})).toEqual([2, 3])
    expect(visibleIndices(photos, f({ unsorted: true }), marks, { a: "x", c: "x" })).toEqual([1, 3])
    expect(visibleIndices(photos, f({ rating: 3, flag: "pick" }), marks, {})).toEqual([0])
    // Folders: only photos sorted into one of the chosen folders; none chosen is any.
    expect(isFiltering(f({ folders: ["x"] }))).toBe(true)
    expect(visibleIndices(photos, f({ folders: ["x"] }), marks, { a: "x", b: "y", c: "x" })).toEqual([0, 2])
    expect(visibleIndices(photos, f({ folders: ["x", "y"] }), marks, { a: "x", b: "y" })).toEqual([0, 1])
    expect(visibleIndices(photos, f({ folders: ["x"], unsorted: true }), marks, { a: "x" })).toEqual([])
    expect(matchesFilter(f({ labels: ["red"] }), NO_MARKS, undefined)).toBe(false)
  })

  it("custom matches any hex label, a preset chip never matches a hex", () => {
    const m = new Map<string, Marks>([...marks, ["d", { rating: 0, colorLabel: "#14b8a6", flag: null }]])
    expect(visibleIndices(photos, f({ labels: ["custom"] }), m, {})).toEqual([3])
    expect(visibleIndices(photos, f({ labels: ["red", "custom"] }), m, {})).toEqual([0, 3])
    expect(visibleIndices(photos, f({ labels: ["blue"] }), m, {})).toEqual([])
    expect(FILTER_LABELS).toEqual([...LABELS, "custom"])
  })

  it("a pinned photo stays although it no longer matches", () => {
    expect(visibleIndices(photos, f({ flag: "pick" }), marks, {}, new Set(["b"]))).toEqual([0, 1])
  })

  it("steps over hidden photos, from a photo that is itself hidden", () => {
    expect(stepVisible([0, 2], 0, 1)).toBe(2)
    expect(stepVisible([0, 2], 1, 1)).toBe(2)
    expect(stepVisible([0, 2], 1, -1)).toBe(0)
    expect(stepVisible([0, 2], 2, 1)).toBeNull()
    expect(stepVisible([], 0, -1)).toBeNull()
  })
})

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
