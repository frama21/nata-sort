import { describe, expect, it } from "bun:test"

import { matchCatalog, type CatalogFile, type MatchCandidate } from "@/shared/lib/catalog"

const entry = (path: string, fp: string, size = 10): CatalogFile => ({
  path,
  size,
  mtime: 0,
  fp,
  rating: 0,
  colorLabel: null,
  flag: null,
  keywords: []
})
const cand = (path: string, fp: string): MatchCandidate => ({ path, size: 10, fp })

describe("matchCatalog", () => {
  const files = { a: entry("a.jpg", "fpA"), b: entry("b.jpg", "fpB") }

  it("keeps an entry whose path still exists", () => {
    const r = matchCatalog(files, new Set(["a", "b"]), [])
    expect(r).toEqual({ found: ["a", "b"], moved: {}, missing: [], ambiguous: {} })
  })

  it("follows a file that moved to exactly one candidate", () => {
    const r = matchCatalog(files, new Set(["b"]), [cand("Keep/a.jpg", "fpA")])
    expect(r.moved).toEqual({ a: "Keep/a.jpg" })
    expect(r.missing).toEqual([])
  })

  it("marks an entry missing when no candidate has its fingerprint", () => {
    const r = matchCatalog(files, new Set(["b"]), [cand("x.jpg", "other")])
    expect(r.missing).toEqual(["a"])
    expect(r.moved).toEqual({})
  })

  it("does not guess when several candidates share the fingerprint", () => {
    const r = matchCatalog(files, new Set(["b"]), [cand("Keep/a.jpg", "fpA"), cand("Cut/a.jpg", "fpA")])
    expect(r.ambiguous).toEqual({ a: ["Keep/a.jpg", "Cut/a.jpg"] })
    expect(r.moved).toEqual({})
  })

  it("never takes a file that is another entry's path", () => {
    const dup = { a: entry("a.jpg", "fpA"), c: entry("c.jpg", "fpA") }
    const r = matchCatalog(dup, new Set(["c"]), [cand("c.jpg", "fpA")])
    expect(r.missing).toEqual(["a"])
  })

  it("does not give one file to two lost entries", () => {
    const dup = { a: entry("a.jpg", "fpA"), c: entry("c.jpg", "fpA") }
    const r = matchCatalog(dup, new Set(), [cand("Keep/x.jpg", "fpA")])
    expect(r.ambiguous).toEqual({ a: ["Keep/x.jpg"], c: ["Keep/x.jpg"] })
  })
})
