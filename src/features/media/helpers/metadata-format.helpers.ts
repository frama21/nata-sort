import i18n from "i18next"

import { parseCaptureDate } from "@/core/media"

/**
 * Format a byte count for display.
 * @param bytes Size in bytes.
 * @returns Text such as "1.5 KB".
 */
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return "0 B"
  const k = 1024
  const sizes = ["B", "KB", "MB", "GB", "TB"]
  // Clamp so a huge (>= 1 PB) size can't index past the array and print "undefined".
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1)
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i]
}

const formatDayObject = (dateObj: Date): string => {
  const day = String(dateObj.getDate()).padStart(2, "0")
  // Month name in the UI language ("Dec" in English, "Des" in Indonesian).
  const month = dateObj.toLocaleString(i18n.resolvedLanguage ?? "en", { month: "short" })
  return `${day} ${month}, ${dateObj.getFullYear()}`
}

const formatDateObject = (dateObj: Date): string => {
  const hours = String(dateObj.getHours()).padStart(2, "0")
  const minutes = String(dateObj.getMinutes()).padStart(2, "0")
  return `${formatDayObject(dateObj)} - ${hours}:${minutes}`
}

/**
 * Format a capture date string (EXIF or ISO) with the time, like "02 Jan, 2023 - 13:04".
 * @param dateStr The date text as stored in the metadata.
 * @returns Display text, or "-" if missing or unparseable.
 */
export const formatDate = (dateStr: string | undefined): string => {
  if (!dateStr) return "-"
  const ms = parseCaptureDate(dateStr)
  return ms === null ? "-" : formatDateObject(new Date(ms))
}

/**
 * Format a millisecond timestamp as a date only, like "15 Nov, 2026".
 * @param ms Milliseconds since the epoch.
 * @returns Display text, or "-" if unknown.
 */
export const formatDay = (ms: number | undefined): string => {
  if (!ms) return "-"
  const d = new Date(ms)
  return Number.isNaN(d.getTime()) ? "-" : formatDayObject(d)
}

/**
 * Format a millisecond timestamp (e.g. File.lastModified) for display.
 * @param ms Milliseconds since the epoch.
 * @returns Display text, or an empty string if unknown.
 */
export const formatTimestamp = (ms: number | undefined): string => {
  if (!ms) return "-"
  const d = new Date(ms)
  return Number.isNaN(d.getTime()) ? "-" : formatDateObject(d)
}

/**
 * Format a duration (seconds) as h:mm:ss or m:ss.
 * @param seconds Duration in seconds.
 * @returns Text such as "1:05" or "1:02:03".
 */
export const formatDuration = (seconds: number | undefined): string => {
  if (!seconds || seconds <= 0) return "-"
  const total = Math.round(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = String(m).padStart(h > 0 ? 2 : 1, "0")
  const ss = String(s).padStart(2, "0")
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

/**
 * Format a bitrate (bits per second) as Mbps/kbps.
 * @param bps Bitrate in bits per second.
 * @returns Text such as "19.5 Mbps" or "640 kbps".
 */
export const formatBitrate = (bps: number | undefined): string => {
  if (!bps || bps <= 0) return "-"
  if (bps >= 1_000_000) return `${(bps / 1_000_000).toFixed(1)} Mbps`
  return `${Math.round(bps / 1000)} kbps`
}
