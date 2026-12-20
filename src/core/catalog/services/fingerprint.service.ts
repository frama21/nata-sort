// File fingerprint of the shared catalog (design-system/foundations/Katalog.mdx, "Fingerprint"): reads the samples
// of a file; the offsets and the hex are in the fingerprint helpers.
import { FP_SAMPLE } from "../constants/index.ts"
import { bytesToHex, fingerprintOffsets } from "../helpers/index.ts"

/**
 * The fingerprint of a file: its size and a hash of three 64 KB samples.
 * @param blob The file (a `File` or any `Blob`).
 * @returns `<size>:<h>:<h>:<h>`.
 */
export const fingerprint = async (blob: Blob): Promise<string> => {
  const parts = await Promise.all(
    fingerprintOffsets(blob.size).map(async o => {
      const bytes = await blob.slice(o, Math.min(o + FP_SAMPLE, blob.size)).arrayBuffer()
      return bytesToHex(await crypto.subtle.digest("SHA-256", bytes)).slice(0, 8)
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
  bytesToHex(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()))
