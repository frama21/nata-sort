import LibRaw from "libraw-wasm"

/**
 * ============================================================
 * RAW IMAGE DECODER SERVICE
 *
 * Strategy (quality first):
 * 1. Extract the LARGEST embedded JPEG preview from the RAW. Most cameras embed
 *    a full / near-full resolution JPEG preview — it is both fast AND sharp.
 *    (The first/smallest embedded JPEG is a tiny thumbnail and looks pixelated,
 *    so we must pick the biggest one.)
 * 2. If there is no decently-sized embedded preview, fall back to a libraw-wasm
 *    decode of the actual sensor data.
 * 3. Convert to a blob/data URL for display.
 * ============================================================
 */

// Full libraw decode allocates the whole file + an RGB buffer + a canvas.
// Above this size we skip the expensive path and rely on the embedded preview.
const MAX_FULL_DECODE_BYTES = 80 * 1024 * 1024 // 80 MB

// An embedded preview at least this wide is considered sharp enough to display
// directly; anything smaller is a thumbnail, so we prefer a libraw decode.
// Kept modest so we use the (reliable) embedded preview for almost every RAW
// and only fall back to the flaky libraw worker when there's truly no preview.
const SHARP_PREVIEW_MIN_WIDTH = 800

// Ignore absurdly long "JPEG" candidates — a real embedded preview is never
// this big, so a longer span means the boundary scan ran into RAW sensor data.
const MAX_CANDIDATE_BYTES = 40 * 1024 * 1024 // 40 MB

// Cap the cached preview's longest side. The embedded preview slice can run to
// end-of-file, so we re-encode the decoded bitmap to a small JPEG instead of
// caching tens of MB per RAW.
const MAX_PREVIEW_DIM = 2048

// Longest side for RAW *thumbnails* (filmstrip/grid) — small and memory-cheap.
const RAW_THUMB_DIM = 512

// Hard ceiling for a single libraw decode so a dead/stuck worker can't hang the
// RAW preview forever.
const LIBRAW_TIMEOUT_MS = 20000

/**
 * libraw-wasm (through at least 1.4.0) ships a broken worker message handler: it
 * reads the promise rejecter from `.throw`, but `runFn` stores it under
 * `.error`. So any worker error throws "n is not a function" inside onmessage
 * and leaves the decode promise pending forever (the RAW spinner hangs).
 * Re-bind the handler to the correct keys, and reject on worker errors, so the
 * promise always settles.
 * @param raw A LibRaw instance whose worker should be patched.
 */
const patchLibRawWorker = (raw: unknown): void => {
  // oxlint-disable-next-line typescript/no-explicit-any
  const r = raw as any
  const worker: Worker | undefined = r?.worker
  if (!worker) return

  worker.onmessage = ({ data }: MessageEvent) => {
    const pending = r.waitForWorker
    if (!pending) return
    r.waitForWorker = false
    if (data?.error) pending.error(data.error)
    else pending.return(data?.out)
  }
  worker.onerror = (event: ErrorEvent) => {
    const pending = r.waitForWorker
    if (!pending) return
    r.waitForWorker = false
    pending.error(event?.message || "libraw worker error")
  }
}

/**
 * Reject if a promise doesn't settle within `ms`.
 * @param promise Promise to wait for.
 * @param ms Timeout in milliseconds.
 * @returns A promise that rejects if `ms` elapses first.
 */
const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const id = setTimeout(() => reject(new Error("libraw decode timed out")), ms)
    promise.then(
      value => {
        clearTimeout(id)
        resolve(value)
      },
      err => {
        clearTimeout(id)
        reject(err)
      }
    )
  })

/**
 * Read the *real* pixel dimensions of a RAW file.
 *
 * ExifReader (and most EXIF libs) return the dimensions of the tiny embedded
 * thumbnail IFD for RAW formats — e.g. a Nikon NEF reports 160×120 — because the
 * true sensor size lives in a SubIFD they don't chase.
 *
 * Instead we read the intrinsic size of the *largest embedded JPEG preview*,
 * which every camera writes at (essentially) full resolution. This is a pure
 * `createImageBitmap` decode with NO libraw worker, so it never contends with an
 * in-flight RAW preview decode — the reason a worker-based read was unreliable
 * when a photo was opened (decode + dimensions racing for the same wasm worker).
 * @param file RAW file to inspect.
 * @returns The dimensions, or `null` if the RAW has no decodable embedded JPEG.
 */
export const getRawDimensions = async (file: File): Promise<{ width: number; height: number } | null> => {
  try {
    if (typeof createImageBitmap !== "function") return null
    const data = new Uint8Array(await file.arrayBuffer())

    // Collect SOI offsets (a JPEG starts with FF D8 FF ...).
    const sois: number[] = []
    for (let i = 0; i + 2 < data.length; i++) {
      if (data[i] === 0xff && data[i + 1] === 0xd8 && data[i + 2] === 0xff) sois.push(i)
    }
    if (sois.length === 0) return null

    // Largest byte-spans first — the full-res preview is the biggest JPEG.
    const candidates = sois
      .map((start, idx) => {
        const next = idx + 1 < sois.length ? sois[idx + 1] : data.length
        return { start, end: Math.min(next, start + MAX_CANDIDATE_BYTES) }
      })
      .sort((a, b) => b.end - b.start - (a.end - a.start))

    // The embedded JPEG is stored unrotated: a portrait shot (EXIF orientation 5-8) is its size turned on its side.
    const turned = swapsSides(readTiffOrientation(data))

    // Return the embedded JPEG with the largest area that actually decodes.
    let best: { width: number; height: number } | null = null
    for (const c of candidates.slice(0, 6)) {
      const blob = new Blob([data.slice(c.start, c.end)], { type: "image/jpeg" })
      try {
        const bitmap = await createImageBitmap(blob)
        const { width, height } = bitmap
        bitmap.close()
        if (!best || width * height > best.width * best.height) best = { width, height }
      } catch {
        // Not a decodable JPEG at this offset — skip.
      }
    }
    return best && turned ? { width: best.height, height: best.width } : best
  } catch {
    return null
  }
}

/**
 * Decode a RAW file to a URL the browser can display. By default only the embedded JPEG is used (fast and
 * worker-free), however small it is, and `sharp` says whether it is wide enough to be shown as is. With
 * `full`, a libraw decode of the sensor data is tried first (the embedded preview is the fallback).
 * @param file RAW file to decode.
 * @param opts `full` tries libraw (when the file is small enough) instead of settling for the embedded preview.
 * @returns The preview URL and whether it is sharp, or `null` on failure.
 */
export const decodeRawImage = async (
  file: File,
  opts?: { full?: boolean }
): Promise<{ url: string; sharp: boolean } | null> => {
  try {
    const embedded = await extractEmbeddedPreview(file)
    const sharp = embedded !== null && embedded.width >= SHARP_PREVIEW_MIN_WIDTH

    if (opts?.full && file.size <= MAX_FULL_DECODE_BYTES) {
      const full = await decodeWithLibRaw(file)
      if (full) {
        if (embedded) URL.revokeObjectURL(embedded.url)
        return { url: full, sharp: true }
      }
    }

    // The (validated) embedded preview, even if small, when nothing better was asked for or found.
    return embedded ? { url: embedded.url, sharp } : null
  } catch {
    return null
  }
}

/**
 * Fast, worker-free RAW thumbnail for the filmstrip/grid: extract the largest
 * embedded JPEG preview and re-encode it small. Skips the slow/flaky libraw
 * sensor decode entirely, so many thumbnails can be decoded in the background.
 * Returns null when the RAW has no embedded preview.
 * @param file RAW file to decode.
 * @returns A small preview URL (blob URL; the caller revokes it), or `null` if none was found.
 */
export const decodeRawThumbnail = async (file: File): Promise<string | null> => {
  const embedded = await extractEmbeddedPreview(file, RAW_THUMB_DIM)
  return embedded?.url ?? null
}

/**
 * Extract the camera's embedded thumbnail/preview via LibRaw. This works across
 * RAW formats (JPEG or bitmap previews) even when the raw byte-scan finds
 * nothing, and it's cheap — no demosaicing of the full sensor.
 * @param raw An opened LibRaw instance.
 * @returns A preview data URL, or `null` if LibRaw has none.
 */
const libRawThumbnail = async (raw: InstanceType<typeof LibRaw>): Promise<string | null> => {
  try {
    const thumb = await withTimeout(raw.thumbnailData(), LIBRAW_TIMEOUT_MS)
    if (!thumb) return null
    const bytes = thumb.data
    if (!bytes || !(bytes instanceof Uint8Array) || bytes.length === 0) {
      return null
    }
    // Most embedded thumbnails are a complete JPEG file.
    if (thumb.format === "jpeg" || (bytes[0] === 0xff && bytes[1] === 0xd8)) {
      // Copy into a fresh Uint8Array so the Blob part is ArrayBuffer-backed.
      return URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "image/jpeg" }))
    }
    // Otherwise it's a raw RGB bitmap.
    return rgbToDataUrl(bytes, thumb.width, thumb.height)
  } catch {
    return null
  }
}

/**
 * Decode a RAW with libraw-wasm. Tries the embedded thumbnail/preview first
 * (fast & reliable), then falls back to a full sensor decode.
 * @param file RAW file to decode.
 * @returns A preview data URL, or `null` on failure.
 */
const decodeWithLibRaw = async (file: File): Promise<string | null> => {
  let raw: InstanceType<typeof LibRaw> | null = null
  try {
    raw = new LibRaw()
    patchLibRawWorker(raw) // work around the upstream hang-on-error bug

    const arrayBuffer = await file.arrayBuffer()
    const fileBuffer = new Uint8Array(arrayBuffer)

    await withTimeout(
      raw.open(fileBuffer, {
        useCameraWb: true,
        userQual: 3, // AHD interpolation
        halfSize: true, // half-res is fast & memory-safe; embedded JPEG covers sharpness
        outputColor: 1, // sRGB
        outputBps: 8,
        noAutoBright: false
      }),
      LIBRAW_TIMEOUT_MS
    )

    // 1) Fast, reliable path: the camera's embedded thumbnail/preview.
    const thumb = await libRawThumbnail(raw)
    if (thumb) return thumb

    // 2) Last resort: decode the actual sensor data.
    const meta = await withTimeout(raw.metadata(), LIBRAW_TIMEOUT_MS).catch(() => null)
    const imageDataResult = await withTimeout(raw.imageData(), LIBRAW_TIMEOUT_MS)

    const imageData = imageDataResult?.data
    const width = imageDataResult?.width || meta?.width || 0
    const height = imageDataResult?.height || meta?.height || 0

    if (!imageData || !(imageData instanceof Uint8Array) || imageData.length === 0) {
      return null
    }

    if (checkIfAllWhite(imageData)) return null

    return rgbToDataUrl(imageData, width, height)
  } catch {
    return null
  } finally {
    // libraw spawns one worker per instance — terminate it so decoding many
    // RAW files doesn't accumulate workers.
    try {
      // oxlint-disable-next-line typescript/no-explicit-any
      ;(raw as any)?.worker?.terminate?.()
    } catch {
      /* ignore */
    }
  }
}

/**
 * Re-encode a decoded bitmap to a small, bounded JPEG data URL so we never cache
 * the original (possibly tens-of-MB) source slice.
 * @param bitmap Decoded bitmap.
 * @param maxDim Longest side of the output, in pixels.
 * @param orientation EXIF orientation (1-8) to stand the picture upright with.
 * @returns A JPEG data URL, or `null` if encoding failed.
 */
const bitmapToDataUrl = (bitmap: ImageBitmap, maxDim = MAX_PREVIEW_DIM, orientation = 1): string | null => {
  try {
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
    const w = Math.max(1, Math.round(bitmap.width * scale))
    const h = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement("canvas")
    canvas.width = swapsSides(orientation) ? h : w
    canvas.height = swapsSides(orientation) ? w : h
    const ctx = canvas.getContext("2d")
    if (!ctx) return null
    drawOriented(ctx, bitmap, orientation, w, h)
    return canvas.toDataURL("image/jpeg", 0.9)
  } catch {
    return null
  }
}

// JPEG frame headers (SOF) hold the size; C4 (DHT), C8 (JPG) and CC (DAC) share the range but are not frames.
const isSof = (marker: number): boolean =>
  marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc

// A real preview declares its frame size within the first few header segments.
const HEADER_SCAN_BYTES = 64 * 1024

/**
 * Read the frame size of a JPEG from its header without decoding it: walk the marker segments after SOI until
 * the SOF. Anything else (no SOF in the first 64 KB, an odd marker, a truncated segment) is "not a JPEG".
 * @param data The whole file.
 * @param start Offset of the SOI marker.
 * @param end Offset where this candidate stops.
 * @returns The declared size, or `null`.
 */
const readJpegSize = (data: Uint8Array, start: number, end: number): { width: number; height: number } | null => {
  const limit = Math.min(end, start + HEADER_SCAN_BYTES)
  let pos = start + 2
  while (pos + 4 <= limit && data[pos] === 0xff) {
    const marker = data[pos + 1]
    if (marker === 0xff) {
      pos++ // fill byte
      continue
    }
    if (isSof(marker)) {
      if (pos + 9 > limit) return null
      const height = (data[pos + 5] << 8) | data[pos + 6]
      const width = (data[pos + 7] << 8) | data[pos + 8]
      return width > 0 && height > 0 ? { width, height } : null
    }
    // Only segments with a length can precede the SOF (not RST/EOI/SOS/TEM/stuffing).
    if (marker < 0xc0 || (marker >= 0xd0 && marker <= 0xda)) return null
    pos += 2 + ((data[pos + 2] << 8) | data[pos + 3])
  }
  return null
}

/**
 * The EXIF orientation (1-8) a RAW file stores in its first TIFF directory (CR2, NEF, ARW, DNG and the like are TIFF
 * containers). The embedded preview JPEG is usually stored unrotated, so a portrait shot is only portrait by this tag.
 * @param data The whole file.
 * @returns The orientation, or 1 (upright) when the file has no readable tag.
 */
const readTiffOrientation = (data: Uint8Array): number => {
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
 * @returns True when an Exif APP1 segment comes first.
 */
const hasOwnExif = (data: Uint8Array, start: number): boolean =>
  data[start + 2] === 0xff &&
  data[start + 3] === 0xe1 &&
  data[start + 6] === 0x45 &&
  data[start + 7] === 0x78 &&
  data[start + 8] === 0x69 &&
  data[start + 9] === 0x66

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
const drawOriented = (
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
const swapsSides = (orientation: number): boolean => orientation >= 5

/**
 * Decode one candidate straight to a bounded JPEG: the browser downsizes while decoding (the full-size bitmap is
 * never built) and an OffscreenCanvas encodes off the main thread. Without OffscreenCanvas it uses a canvas data URL.
 * @param blob The candidate bytes.
 * @param size The frame size read from its header.
 * @param maxDim Longest side of the output, in pixels.
 * @param orientation EXIF orientation (1-8) to stand the picture upright with.
 * @returns The preview URL, or `null` if the candidate does not decode or encode.
 */
const decodeScaled = async (
  blob: Blob,
  size: { width: number; height: number },
  maxDim: number,
  orientation: number
): Promise<string | null> => {
  let bitmap: ImageBitmap | null = null
  try {
    const landscape = size.width >= size.height
    const side = Math.min(maxDim, landscape ? size.width : size.height)
    bitmap = await createImageBitmap(
      blob,
      landscape ? { resizeWidth: side, resizeQuality: "medium" } : { resizeHeight: side, resizeQuality: "medium" }
    )
    if (typeof OffscreenCanvas === "undefined") return bitmapToDataUrl(bitmap, maxDim, orientation)
    const turned = swapsSides(orientation)
    const canvas = new OffscreenCanvas(
      turned ? bitmap.height : bitmap.width,
      turned ? bitmap.width : bitmap.height
    )
    const ctx = canvas.getContext("2d")
    if (!ctx) return null
    drawOriented(ctx, bitmap, orientation)
    return URL.createObjectURL(await canvas.convertToBlob({ type: "image/jpeg", quality: 0.85 }))
  } catch {
    return null // Not a decodable JPEG at this offset.
  } finally {
    bitmap?.close()
  }
}

/**
 * The old path, for files whose candidates have no readable header: decode up to the 6 largest spans in full and
 * keep the one with the widest decoded bitmap, re-encoded as a data URL.
 * @param data The whole file.
 * @param candidates Byte spans that start with SOI, largest first.
 * @param maxDim Longest side of the output, in pixels.
 * @param orientation EXIF orientation (1-8) of the RAW, for previews that carry none of their own.
 * @returns The widest decodable preview, or `null`.
 */
const decodeWidest = async (
  data: Uint8Array,
  candidates: { start: number; end: number }[],
  maxDim: number,
  orientation: number
): Promise<{ url: string; width: number } | null> => {
  let best: { url: string; width: number } | null = null
  for (const c of candidates.slice(0, 6)) {
    const blob = new Blob([data.slice(c.start, c.end)], { type: "image/jpeg" })
    try {
      const bitmap = await createImageBitmap(blob)
      const width = bitmap.width
      if (!best || width > best.width) {
        // Re-encode to a small JPEG so we don't cache the giant source slice.
        const url = bitmapToDataUrl(bitmap, maxDim, hasOwnExif(data, c.start) ? 1 : orientation)
        bitmap.close()
        if (url) best = { url, width }
      } else {
        bitmap.close()
      }
    } catch {
      // Not a decodable JPEG at this offset — skip.
    }
  }
  return best
}

/**
 * Find the embedded JPEG previews in a RAW file and return the widest one that decodes, re-encoded to at most
 * `maxDim` px. Candidates run from a SOI marker (0xFFD8FF) to the next SOI (or end of file); the decoder finds
 * the real EOI itself, so the preview is never truncated by a hand-rolled EOI scan (Sony ARW). Candidates are
 * ranked by the size in their JPEG header, so sensor data that merely starts with FF D8 FF is never decoded and
 * only the winner is decoded. Files with no readable header fall back to decoding the largest spans.
 * @param file RAW file to scan.
 * @param maxDim Longest side of the output, in pixels.
 * @returns The preview URL (a blob URL, or a data URL on the fallbacks) with the original preview width, or `null`.
 */
const extractEmbeddedPreview = async (
  file: File,
  maxDim = MAX_PREVIEW_DIM
): Promise<{ url: string; width: number } | null> => {
  try {
    const data = new Uint8Array(await file.arrayBuffer())

    // SOI offsets (FF D8 FF), found with native jumps between the 0xFF bytes.
    const sois: number[] = []
    for (let i = data.indexOf(0xff); i !== -1 && i + 2 < data.length; i = data.indexOf(0xff, i + 1)) {
      if (data[i + 1] === 0xd8 && data[i + 2] === 0xff) sois.push(i)
    }
    if (sois.length === 0) return null

    // Each candidate spans from its SOI to the next SOI (or EOF), capped.
    const spans = sois.map((start, idx) => {
      const next = idx + 1 < sois.length ? sois[idx + 1] : data.length
      return { start, end: Math.min(next, start + MAX_CANDIDATE_BYTES) }
    })
    const bySpan = [...spans].sort((a, b) => b.end - b.start - (a.end - a.start))

    if (typeof createImageBitmap !== "function") {
      // No validation available — trust the largest candidate.
      const c = bySpan[0]
      const blob = new Blob([data.slice(c.start, c.end)], { type: "image/jpeg" })
      return { url: URL.createObjectURL(blob), width: Number.MAX_SAFE_INTEGER }
    }

    const sized = bySpan
      .map(c => ({ ...c, size: readJpegSize(data, c.start, c.end) }))
      .filter((c): c is typeof c & { size: { width: number; height: number } } => c.size !== null)
      .sort((a, b) => b.size.width - a.size.width || b.end - b.start - (a.end - a.start))
    const orientation = readTiffOrientation(data)
    if (sized.length === 0) return decodeWidest(data, bySpan, maxDim, orientation)

    for (const c of sized) {
      const url = await decodeScaled(
        new Blob([data.subarray(c.start, c.end)], { type: "image/jpeg" }),
        c.size,
        maxDim,
        hasOwnExif(data, c.start) ? 1 : orientation
      )
      if (url) return { url, width: c.size.width }
    }
    return null
  } catch {
    return null
  }
}

/**
 * Convert RGB(A)/grayscale pixel data to a data URL via Canvas.
 * @param pixelData RGB, RGBA, or grayscale samples.
 * @param width Image width in pixels.
 * @param height Image height in pixels.
 * @returns A data URL, or `null` if the canvas is unavailable.
 */
const rgbToDataUrl = (pixelData: Uint8Array, width: number, height: number): string | null => {
  try {
    if (width <= 0 || height <= 0) return null
    const pixelCount = width * height

    // libraw may emit 1 (grayscale), 3 (RGB) or 4 (RGBA) channels.
    const channels = Math.max(1, Math.round(pixelData.length / pixelCount))
    if (channels < 1 || channels > 4) return null

    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext("2d")
    if (!ctx) return null

    const imageData = ctx.createImageData(width, height)
    const out = imageData.data
    const maxSrc = Math.min(pixelData.length, pixelCount * channels)

    for (let s = 0, d = 0; s < maxSrc; s += channels, d += 4) {
      if (channels >= 3) {
        out[d] = pixelData[s]
        out[d + 1] = pixelData[s + 1]
        out[d + 2] = pixelData[s + 2]
        out[d + 3] = channels === 4 ? pixelData[s + 3] : 255
      } else {
        const v = pixelData[s]
        out[d] = v
        out[d + 1] = v
        out[d + 2] = v
        out[d + 3] = 255
      }
    }

    ctx.putImageData(imageData, 0, 0)
    return canvas.toDataURL("image/jpeg", 0.92)
  } catch {
    return null
  }
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================

/**
 * Check whether the decoded RGB data is essentially all white (255) — a sign
 * that the libraw decode failed. Samples are spread across the whole buffer.
 * @param data Decoded RGB samples.
 * @returns `true` if the sampled pixels are all white.
 */
const checkIfAllWhite = (data: Uint8Array): boolean => {
  if (data.length === 0) return true
  const samples = 2000
  const step = Math.max(1, Math.floor(data.length / samples))
  let whiteCount = 0
  let checked = 0
  for (let i = 0; i < data.length; i += step) {
    if (data[i] === 255) whiteCount++
    checked++
  }
  return checked > 0 && whiteCount / checked > 0.95
}
