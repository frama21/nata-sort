// File fingerprint of the shared catalog (design-system/foundations/Katalog.mdx, "Fingerprint"):
// `fp = "<size>:<h(start)>:<h(middle)>:<h(end)>"`, `h` = the first 8 hex of the SHA-256 of a 64 KB sample.
// Identical in all three apps; design-system/lib/catalog-fixtures/fingerprint-cases.json is the contract.
import { FP_SAMPLE } from "../constants/index.ts"

/**
 * Offsets of the three samples (start, middle, end). A file under 192 KB gets overlapping samples.
 * @param size The file size in bytes.
 * @returns The three offsets.
 */
export const fingerprintOffsets = (size: number): [number, number, number] => {
  const last = Math.max(0, size - FP_SAMPLE)
  return [0, Math.floor(last / 2), last]
}

/**
 * The bytes of a buffer as lowercase hex.
 * @param buf The buffer (a digest).
 * @returns The hex string.
 */
export const bytesToHex = (buf: ArrayBuffer): string =>
  [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("")
