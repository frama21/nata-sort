import i18n from "i18next"
import { describe, expect, it } from "bun:test"
import { stubGetter } from "@/test/globals"

import {
  formatBitrate,
  formatDate,
  formatDay,
  formatDuration,
  formatFileSize,
  formatTimestamp
} from "../../../services/metadata-format"

describe("formatters", () => {
  it.each([
    [0, "0 B"],
    [512, "512 B"],
    [1536, "1.5 KB"],
    [5 * 1024 ** 3, "5 GB"],
    [3 * 1024 ** 5, "3072 TB"]
  ])("formatFileSize(%d) = %s", (bytes, text) => {
    expect(formatFileSize(bytes)).toBe(text)
  })

  it.each([
    [undefined, "-"],
    [0, "-"],
    [65, "1:05"],
    [3723, "1:02:03"]
  ])("formatDuration(%j) = %s", (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text)
  })

  it.each([
    [undefined, "-"],
    [640_000, "640 kbps"],
    [19_500_000, "19.5 Mbps"]
  ])("formatBitrate(%j) = %s", (bps, text) => {
    expect(formatBitrate(bps)).toBe(text)
  })
})

describe("formatDay", () => {
  it("shows the date only, like Photo info without the time", () => {
    expect(formatDay(new Date(2026, 10, 15, 18, 3).getTime())).toBe("15 Nov, 2026")
  })
  it("names the month in the UI language", async () => {
    const dec = new Date(2026, 11, 13).getTime()
    expect(formatDay(dec)).toBe("13 Dec, 2026")
    await i18n.changeLanguage("id")
    try {
      expect(formatDay(dec)).toBe("13 Des, 2026")
    } finally {
      await i18n.changeLanguage("en")
    }
  })
  it("shows a dash when unknown", () => {
    expect(formatDay(undefined)).toBe("-")
    expect(formatDay(0)).toBe("-")
  })
})

describe("date formatting", () => {
  const d = (y: number, mo: number, day: number, h = 0, mi = 0) => new Date(y, mo - 1, day, h, mi)

  it("formats EXIF dates with the time", () => {
    expect(formatDate("2023:01:02 13:04:05")).toBe("02 Jan, 2023 - 13:04")
  })

  it("shows a dash for missing or unparseable dates", () => {
    expect(formatDate(undefined)).toBe("-")
    expect(formatDate("nonsense")).toBe("-")
    expect(formatDate("   ")).toBe("-")
  })

  it("formats timestamps with the time, in the UI language", async () => {
    const ms = d(2026, 12, 13, 9, 5).getTime()
    expect(formatTimestamp(ms)).toBe("13 Dec, 2026 - 09:05")
    await i18n.changeLanguage("id")
    try {
      expect(formatTimestamp(ms)).toBe("13 Des, 2026 - 09:05")
    } finally {
      await i18n.changeLanguage("en")
    }
  })

  it("shows a dash for an unknown or invalid timestamp", () => {
    expect(formatTimestamp(undefined)).toBe("-")
    expect(formatTimestamp(Number.NaN)).toBe("-")
    expect(formatTimestamp(Number.POSITIVE_INFINITY)).toBe("-")
    expect(formatDay(Number.POSITIVE_INFINITY)).toBe("-")
  })

  it("falls back to English when the UI language is not resolved yet", () => {
    stubGetter(i18n, "resolvedLanguage", () => undefined)
    expect(formatDay(d(2026, 3, 1).getTime())).toBe("01 Mar, 2026")
  })

  it("formats long durations with hours", () => {
    expect(formatDuration(3600)).toBe("1:00:00")
    expect(formatBitrate(0)).toBe("-")
  })
})
