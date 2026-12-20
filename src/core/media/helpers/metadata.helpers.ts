/* oxlint-disable typescript/no-explicit-any */

/**
 * First positive number from a value that may be a number, string, or array.
 * @param v Value that may be a number, string, or array.
 * @returns The first positive number, or `undefined`.
 */
export const toNum = (v: any): number | undefined => {
  if (v == null) return undefined
  const raw = Array.isArray(v) ? v[0] : v
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : undefined
}

/**
 * Megapixels rounded to 1 decimal place, or 0 when dimensions are unknown.
 * @param width Width in pixels.
 * @param height Height in pixels.
 * @returns Megapixels to one decimal, or 0.
 */
export const megapixelsFrom = (width: number, height: number): number =>
  width && height ? Math.round(((width * height) / 1_000_000) * 10) / 10 : 0

/**
 * First non-empty trimmed string from the given values.
 * @param vals Candidate values, in priority order.
 * @returns The first non-empty trimmed string, or `undefined`.
 */
export const str = (...vals: any[]): string | undefined => {
  for (const v of vals) {
    if (typeof v === "string" && v.trim()) return v.trim()
  }
  return undefined
}

/**
 * First tag description (ExifReader tags expose a `description` field).
 * @param tags ExifReader tags, in priority order.
 * @returns The first non-empty tag description, or `undefined`.
 */
export const desc = (...tags: any[]): string | undefined => {
  for (const t of tags) {
    const d = t?.description
    if (typeof d === "string" && d.trim() && d.trim() !== "Undefined") {
      return d.trim()
    }
  }
  return undefined
}

/**
 * Parse the many date shapes that EXIF and mediainfo emit into a Date.
 * Handles: "2023:01:02 13:04:05" (EXIF), "2023-01-02 13:04:05",
 * "UTC 2023-01-02 13:04:05" (mediainfo), ISO 8601 with "T", and date-only.
 * Returns null when unparseable.
 * @param raw Date text from EXIF or mediainfo.
 * @returns The parsed date, or `null` if it is invalid.
 */
const parseFlexibleDate = (raw: string): Date | null => {
  let s = raw.trim()
  if (!s) return null

  // Strip a leading timezone token like "UTC " that mediainfo prepends.
  s = s.replace(/^[A-Z]{2,4}\s+/, "")

  // Already ISO-ish (has a "T") — let Date handle it directly.
  if (s.includes("T")) {
    const iso = new Date(s)
    if (!Number.isNaN(iso.getTime())) return iso
  }

  const [datePartRaw, ...timeParts] = s.split(/\s+/)
  // EXIF uses colons in the date ("2023:01:02"); normalize to dashes.
  const datePart = datePartRaw.replaceAll(":", "-")
  const timePart = timeParts.join(" ") || "00:00:00"

  const candidate = new Date(`${datePart}T${timePart}`)
  if (!Number.isNaN(candidate.getTime())) return candidate

  // Last resort: let the engine try the original string.
  const fallback = new Date(raw)
  return Number.isNaN(fallback.getTime()) ? null : fallback
}

/**
 * Convert a capture-date string to a timestamp (ms), or null if unparseable.
 * Used to order photos chronologically.
 * @param dateStr Capture-date text, if known.
 * @returns Milliseconds since the epoch, or `null`.
 */
export const parseCaptureDate = (dateStr: string | undefined): number | null => {
  if (!dateStr) return null
  const d = parseFlexibleDate(dateStr)
  return d ? d.getTime() : null
}
