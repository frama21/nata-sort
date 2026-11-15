// File fingerprint of the shared catalog (design-system/foundations/Katalog.mdx, "Fingerprint"):
// `fp = "<size>:<h(start)>:<h(middle)>:<h(end)>"`, `h` = the first 8 hex of the SHA-256 of a 64 KB sample.
// Identical in all three apps; design-system/lib/catalog-fixtures/fingerprint-cases.json is the contract.

/** Length of one sample: 64 KB. */
export const FP_SAMPLE = 65536

/**
 * Offsets of the three samples (start, middle, end). A file under 192 KB gets overlapping samples.
 * @param size The file size in bytes.
 * @returns The three offsets.
 */
export const fingerprintOffsets = (size: number): [number, number, number] => {
  const last = Math.max(0, size - FP_SAMPLE)
  return [0, Math.floor(last / 2), last]
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("")

/**
 * The fingerprint of a file: its size and a hash of three 64 KB samples.
 * @param blob The file (a `File` or any `Blob`).
 * @returns `<size>:<h>:<h>:<h>`.
 */
export const fingerprint = async (blob: Blob): Promise<string> => {
  const parts = await Promise.all(
    fingerprintOffsets(blob.size).map(async o => {
      const bytes = await blob.slice(o, Math.min(o + FP_SAMPLE, blob.size)).arrayBuffer()
      return hex(await crypto.subtle.digest("SHA-256", bytes)).slice(0, 8)
    })
  )
  return `${blob.size}:${parts.join(":")}`
}

/**
 * The SHA-256 of the whole file, only to tell apart candidates that share a fingerprint.
 * @param blob The file.
 * @returns The hash in hex.
 */
export const fullHash = async (blob: Blob): Promise<string> =>
  hex(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()))
