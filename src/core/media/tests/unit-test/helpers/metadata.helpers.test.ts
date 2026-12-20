import "@/test/node-env"
import { describe, expect, it } from "bun:test"

import { parseCaptureDate } from "@/core/media"

describe("parseCaptureDate", () => {
  const local = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) =>
    new Date(y, mo - 1, d, h, mi, s).getTime()

  it.each([
    ["EXIF colon format", "2023:01:02 13:04:05", local(2023, 1, 2, 13, 4, 5)],
    ["dashed format", "2023-01-02 13:04:05", local(2023, 1, 2, 13, 4, 5)],
    ["mediainfo UTC prefix", "UTC 2023-01-02 13:04:05", local(2023, 1, 2, 13, 4, 5)],
    ["date only", "2023:01:02", local(2023, 1, 2)]
  ])("parses the %s", (_, input, expected) => {
    expect(parseCaptureDate(input)).toBe(expected)
  })

  it("parses ISO 8601 with a timezone", () => {
    expect(parseCaptureDate("2023-01-02T13:04:05Z")).toBe(Date.UTC(2023, 0, 2, 13, 4, 5))
  })

  it.each([undefined, "", "not a date"])("returns null for %j", input => {
    expect(parseCaptureDate(input)).toBeNull()
  })

  it("parses ISO text with a T, and falls back to the engine for odd text", () => {
    const d = (y: number, mo: number, day: number, h = 0, mi = 0) => new Date(y, mo - 1, day, h, mi)
    expect(parseCaptureDate("2023-01-02T13:04:05")).toBe(d(2023, 1, 2, 13, 4).getTime() + 5000)
    // no ISO shape: the engine fallback parses the original text
    expect(parseCaptureDate("Jan 5 2023")).toBe(new Date("Jan 5 2023").getTime())
    expect(parseCaptureDate("Tuesday")).toBeNull()
  })
})
