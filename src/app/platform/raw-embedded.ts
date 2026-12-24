// The parts of the RAW embedded-preview extraction that need no libraw and no DOM, so they run in a worker too (see
// raw-preview.worker.ts) and keep the main thread free: the file read, the JPEG scan and the scaled decode + encode.

// Ignore absurdly long "JPEG" candidates — a real embedded preview is never
// this big, so a longer span means the boundary scan ran into RAW sensor data.
const MAX_CANDIDATE_BYTES = 40 * 1024 * 1024 // 40 MB

// A real preview declares its frame size within the first few header segments.
const HEADER_SCAN_BYTES = 64 * 1024

/**
 * The marker segments that follow a SOI, up to the first thing that is not a segment with a length.
 * @param data The whole file.
 * @param start Offset of the SOI marker.
 * @param limit Offset to stop at.
 * @yields {{ marker: number; pos: number; next: number }} Each segment's marker, its offset and the offset after it.
 */
function* headerSegments(data: Uint8Array, start: number, limit: number) {
  let pos = start + 2
  while (pos + 4 <= limit && data[pos] === 0xff) {
    const marker = data[pos + 1]
    if (marker === 0xff) {
      pos++ // fill byte
      continue
    }
    // Only segments with a length can precede the SOF (not RST/EOI/SOS/TEM/stuffing).
    if (marker < 0xc0 || (marker >= 0xd0 && marker <= 0xda)) return
    const next = pos + 2 + ((data[pos + 2] << 8) | data[pos + 3])
    yield { marker, pos, next }
    pos = next
  }
}

/**
 * The places in a file where a JPEG may start (FF D8 FF), found with native jumps between the 0xFF bytes. Each
 * candidate spans from its SOI to the next SOI outside its own header segments (an EXIF thumbnail sits inside one),
 * or the end of the file, capped at `MAX_CANDIDATE_BYTES`.
 * @param data The whole file.
 * @returns The candidates in file order (none when the file holds no JPEG).
 */
export const jpegSpans = (data: Uint8Array): { start: number; end: number }[] => {
  const sois: number[] = []
  for (let i = data.indexOf(0xff); i !== -1 && i + 2 < data.length; i = data.indexOf(0xff, i + 1)) {
    if (data[i + 1] === 0xd8 && data[i + 2] === 0xff) sois.push(i)
  }
  return sois.map((start, idx) => {
    let headerEnd = start
    for (const segment of headerSegments(data, start, Math.min(data.length, start + HEADER_SCAN_BYTES))) {
      headerEnd = segment.next
    }
    let after = idx + 1
    while (after < sois.length && sois[after] < headerEnd) after++
    const next = after < sois.length ? sois[after] : data.length
    return { start, end: Math.min(next, start + MAX_CANDIDATE_BYTES) }
  })
}

// JPEG frame headers (SOF) hold the size; C4 (DHT), C8 (JPG) and CC (DAC) share the range but are not frames.
const isSof = (marker: number): boolean =>
  marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc

// The size a SOF segment at `pos` declares, or `null` when it is cut off or empty.
const readSofSize = (data: Uint8Array, pos: number, limit: number): { width: number; height: number } | null => {
  if (pos + 9 > limit) return null
  const height = (data[pos + 5] << 8) | data[pos + 6]
  const width = (data[pos + 7] << 8) | data[pos + 8]
  return width > 0 && height > 0 ? { width, height } : null
}

/**
 * Read the frame size of a JPEG from its header without decoding it: walk the marker segments after SOI until
 * the SOF. Anything else (no SOF in the first 64 KB, an odd marker, a truncated segment) is "not a JPEG".
 * @param data The whole file.
 * @param start Offset of the SOI marker.
 * @param end Offset where this candidate stops.
 * @returns The declared size, or `null`.
 */
export const readJpegSize = (
  data: Uint8Array,
  start: number,
  end: number
): { width: number; height: number } | null => {
  const limit = Math.min(end, start + HEADER_SCAN_BYTES)
  for (const { marker, pos } of headerSegments(data, start, limit)) {
    if (isSof(marker)) return readSofSize(data, pos, limit)
  }
  return null
}

/**
 * The EXIF orientation (1-8) a RAW file stores in its first TIFF directory (CR2, NEF, ARW, DNG and the like are TIFF
 * containers). The embedded preview JPEG is usually stored unrotated, so a portrait shot is only portrait by this tag.
 * @param data The whole file.
 * @returns The orientation, or 1 (upright) when the file has no readable tag.
 */
export const readTiffOrientation = (data: Uint8Array): number => {
  if (data.length < 16) return 1
  const little = data[0] === 0x49 && data[1] === 0x49
  if (!little && !(data[0] === 0x4d && data[1] === 0x4d)) return 1
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const ifd = view.getUint32(4, little)
  if (ifd + 2 > data.length) return 1
  const count = view.getUint16(ifd, little)
  for (let i = 0; i < count && ifd + 2 + (i + 1) * 12 <= data.length; i++) {
    const entry = ifd + 2 + i * 12
    if (view.getUint16(entry, little) !== 0x0112) continue
    const value = view.getUint16(entry + 8, little)
    return value >= 1 && value <= 8 ? value : 1
  }
  return 1
}

/**
 * Whether the JPEG at `start` carries its own EXIF block; then the browser rotates it by that and we must not rotate twice.
 * @param data The whole file.
 * @param start Offset of the JPEG's SOI marker.
 * @returns True when an Exif APP1 segment is among its header segments.
 */
export const hasOwnExif = (data: Uint8Array, start: number): boolean => {
  // The APP1 is not always first: Apple writes a JFIF APP0 before it.
  for (const { marker, pos } of headerSegments(data, start, Math.min(data.length, start + HEADER_SCAN_BYTES))) {
    if (marker === 0xe1 && String.fromCharCode(...data.subarray(pos + 4, pos + 8)) === "Exif") return true
  }
  return false
}

// Canvas transforms (a, b, c, d, e, f) that stand each EXIF orientation 2-8 upright, as functions of the bitmap's w and h.
const ORIENT_MATRIX: Record<number, (w: number, h: number) => [number, number, number, number, number, number]> = {
  2: w => [-1, 0, 0, 1, w, 0],
  3: (w, h) => [-1, 0, 0, -1, w, h],
  4: (_, h) => [1, 0, 0, -1, 0, h],
  5: () => [0, 1, 1, 0, 0, 0],
  6: (_, h) => [0, 1, -1, 0, h, 0],
  7: (w, h) => [0, -1, -1, 0, h, w],
  8: w => [0, -1, 1, 0, 0, w]
}

/**
 * Draw a bitmap upright for an EXIF orientation, on a canvas already sized for the result.
 * @param ctx A 2D context of either canvas kind.
 * @param bitmap The decoded (still unrotated) preview.
 * @param orientation EXIF orientation 1-8.
 * @param w Width to draw the bitmap at (before turning).
 * @param h Height to draw the bitmap at (before turning).
 */
export const drawOriented = (
  ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
  bitmap: ImageBitmap,
  orientation: number,
  w = bitmap.width,
  h = bitmap.height
): void => {
  const matrix = ORIENT_MATRIX[orientation]
  if (matrix) ctx.setTransform(...matrix(w, h))
  ctx.drawImage(bitmap, 0, 0, w, h)
}

/**
 * Whether an orientation turns the picture a quarter (5-8), so its width and height swap.
 * @param orientation EXIF orientation 1-8.
 * @returns True when the sides swap.
 */
export const swapsSides = (orientation: number): boolean => orientation >= 5

/** An embedded JPEG whose header declares its frame size. */
export interface SizedCandidate {
  start: number
  end: number
  size: { width: number; height: number }
}

/**
 * The candidates whose header names a frame size, widest first (the real preview), longest first among equals.
 * Sensor data that merely starts with FF D8 FF has no readable frame and is left out.
 * @param data The whole file.
 * @param spans The candidates from `jpegSpans`.
 * @returns The sized candidates.
 */
export const sizedCandidates = (data: Uint8Array, spans: { start: number; end: number }[]): SizedCandidate[] =>
  spans
    .map(c => ({ ...c, size: readJpegSize(data, c.start, c.end) }))
    .filter((c): c is SizedCandidate => c.size !== null)
    .sort((a, b) => b.size.width - a.size.width || b.end - b.start - (a.end - a.start))

/**
 * Decode one candidate straight to a bounded JPEG: the browser downsizes while decoding (the full-size bitmap is
 * never built) and an OffscreenCanvas encodes. "low" quality lets the JPEG decoder scale by itself, which takes about
 * half the time of "medium" on a phone (350 vs 660 ms for an 18 MP preview) and differs from "high" by less than a
 * grey level (PSNR above 53 dB).
 * @param blob The candidate bytes.
 * @param size The frame size read from its header.
 * @param maxDim Longest side of the output, in pixels.
 * @param orientation EXIF orientation (1-8) to stand the picture upright with.
 * @returns The JPEG, or `null` if the candidate does not decode or encode.
 */
const decodeScaledBlob = async (
  blob: Blob,
  size: { width: number; height: number },
  maxDim: number,
  orientation: number
): Promise<Blob | null> => {
  let bitmap: ImageBitmap | null = null
  try {
    const landscape = size.width >= size.height
    const side = Math.min(maxDim, landscape ? size.width : size.height)
    bitmap = await createImageBitmap(
      blob,
      landscape ? { resizeWidth: side, resizeQuality: "low" } : { resizeHeight: side, resizeQuality: "low" }
    )
    // The resize above goes by the header, but the browser has already turned a JPEG with its own EXIF, so the side
    // it bounded may be the short one (or the picture even scaled up): bound the longest side of what came out.
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
    const w = Math.round(bitmap.width * scale)
    const h = Math.round(bitmap.height * scale)
    const turned = swapsSides(orientation)
    const canvas = new OffscreenCanvas(turned ? h : w, turned ? w : h)
    const ctx = canvas.getContext("2d")
    if (!ctx) return null
    drawOriented(ctx, bitmap, orientation, w, h)
    return await canvas.convertToBlob({ type: "image/jpeg", quality: 0.85 })
  } catch {
    return null // Not a decodable JPEG at this offset.
  } finally {
    bitmap?.close()
  }
}

/** The preview as a JPEG with the width of the embedded original, or `"unsupported"` when this context cannot do it. */
export type ScaledPreview = { blob: Blob; width: number } | null | "unsupported"

/**
 * The widest embedded JPEG of a RAW file, scaled to at most `maxDim` px. Needs `createImageBitmap`, `OffscreenCanvas`
 * and a candidate with a readable header; without them the caller falls back to the slower paths of raw-decoder.ts.
 * @param file RAW file to scan.
 * @param maxDim Longest side of the output, in pixels.
 * @returns The preview, `null` when the file has none that decodes, or `"unsupported"`.
 */
export const scaledPreviewBlob = async (file: File, maxDim: number): Promise<ScaledPreview> => {
  if (typeof createImageBitmap !== "function" || typeof OffscreenCanvas === "undefined") return "unsupported"
  try {
    const data = new Uint8Array(await file.arrayBuffer())
    const spans = jpegSpans(data)
    if (spans.length === 0) return null
    const sized = sizedCandidates(data, spans)
    if (sized.length === 0) return "unsupported"
    const orientation = readTiffOrientation(data)
    for (const c of sized) {
      const blob = await decodeScaledBlob(
        new Blob([data.subarray(c.start, c.end)], { type: "image/jpeg" }),
        c.size,
        maxDim,
        hasOwnExif(data, c.start) ? 1 : orientation
      )
      if (blob) return { blob, width: c.size.width }
    }
    return null
  } catch {
    return null
  }
}
