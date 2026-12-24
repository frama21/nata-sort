import { needsExpansion } from "./dng-tiff"
import LibRaw from "./engines/libraw/index.js"
import type { PreviewRequest } from "./raw-preview.worker"
import { createWorkerPool } from "./worker-pool"
import {
  drawOriented,
  hasOwnExif,
  jpegSpans,
  readJpegSize,
  readTiffOrientation,
  scaledPreviewBlob,
  type ScaledPreview,
  sizedCandidates,
  swapsSides
} from "./raw-embedded"

/**
 * ============================================================
 * RAW IMAGE DECODER SERVICE
 *
 * Strategy (quality first):
 * 1. Extract the LARGEST embedded JPEG preview from the RAW. Most cameras embed
 *    a full / near-full resolution JPEG preview — it is both fast AND sharp.
 *    (The first/smallest embedded JPEG is a tiny thumbnail and looks pixelated,
 *    so we must pick the biggest one.)
 * 2. If there is no decently-sized embedded preview, fall back to a LibRaw
 *    decode of the actual sensor data (engines/libraw). A DNG it cannot decode
 *    (JPEG XL, GoPro VC-5) is expanded first (dng-expand.ts).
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

// Cap the cached preview's longest side. The embedded preview slice can run to
// end-of-file, so we re-encode the decoded bitmap to a small JPEG instead of
// caching tens of MB per RAW.
const MAX_PREVIEW_DIM = 2048

// Longest side of a full decode (asked for by zooming in): more detail than the preview at a bounded memory cost.
const MAX_FULL_DIM = 4096

// Reading only the sensor size still holds the whole file in LibRaw's memory: above this the embedded JPEG answers.
const MAX_IDENTIFY_BYTES = 256 * 1024 * 1024

// LibRaw's size must beat the embedded JPEG's area by this much to replace it: below, the two differ only by the
// sensor's border pixels, and the camera's own size is the one people know.
const SENSOR_OVER_PREVIEW = 1.2

// Longest side for RAW *thumbnails* (filmstrip/grid) — small and memory-cheap.
const RAW_THUMB_DIM = 512

// Hard ceiling for a single libraw decode so a dead/stuck worker can't hang the
// RAW preview forever.
const LIBRAW_TIMEOUT_MS = 20000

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
 * The pixel dimensions of a RAW file: those of its largest embedded JPEG, or LibRaw's sensor size when the file has no
 * JPEG or only one much smaller than the sensor image.
 * @param file RAW file to inspect.
 * @returns The upright dimensions, or `null` when neither is known.
 */
export const getRawDimensions = async (file: File): Promise<{ width: number; height: number } | null> => {
  const embedded = await embeddedSize(file)
  const sensor = file.size <= MAX_IDENTIFY_BYTES ? await sensorSize(file) : null
  if (!sensor) return embedded
  if (!embedded) return sensor
  return sensor.width * sensor.height > embedded.width * embedded.height * SENSOR_OVER_PREVIEW ? sensor : embedded
}

/**
 * The sensor size LibRaw reads from the file's metadata, without decoding it.
 * @param file RAW file to inspect.
 * @returns The upright size, or `null` when LibRaw cannot tell.
 */
const sensorSize = async (file: File): Promise<{ width: number; height: number } | null> => {
  let raw: LibRaw | null = null
  try {
    const libraw = (raw = openWorker())
    await withTimeout(libraw.open(new Uint8Array(await file.arrayBuffer())), LIBRAW_TIMEOUT_MS)
    const meta = await withTimeout(libraw.metadata(), LIBRAW_TIMEOUT_MS)
    return meta && meta.width > 0 && meta.height > 0 ? { width: meta.width, height: meta.height } : null
  } catch {
    return null
  } finally {
    raw?.dispose()
  }
}

/**
 * The size of the *largest embedded JPEG preview*.
 *
 * ExifReader (and most EXIF libs) return the dimensions of the tiny embedded
 * thumbnail IFD for RAW formats — e.g. a Nikon NEF reports 160×120 — because the
 * true sensor size lives in a SubIFD they don't chase.
 *
 * Every current camera writes it at (essentially) full resolution. This is a pure
 * `createImageBitmap` decode with no LibRaw worker.
 * @param file RAW file to inspect.
 * @returns The dimensions, or `null` if the RAW has no decodable embedded JPEG.
 */
const embeddedSize = async (file: File): Promise<{ width: number; height: number } | null> => {
  try {
    if (typeof createImageBitmap !== "function") return null
    const data = new Uint8Array(await file.arrayBuffer())
    const spans = jpegSpans(data)
    if (spans.length === 0) return null

    // The embedded JPEG is stored unrotated: a portrait shot (EXIF orientation 5-8) is its size turned on its side.
    const turned = swapsSides(readTiffOrientation(data))
    const upright = (size: { width: number; height: number }) =>
      turned ? { width: size.height, height: size.width } : size

    // The header names each candidate's size, so only the biggest one is checked with a (tiny, scaled) decode: sensor
    // data that merely starts with FF D8 FF, or a JPEG the browser cannot read, falls through to the next.
    const sized = spans
      .map(c => ({ ...c, size: readJpegSize(data, c.start, c.end) }))
      .filter((c): c is typeof c & { size: { width: number; height: number } } => c.size !== null)
      .sort((a, b) => b.size.width * b.size.height - a.size.width * a.size.height)
    for (const c of sized) {
      try {
        const bitmap = await createImageBitmap(new Blob([data.subarray(c.start, c.end)], { type: "image/jpeg" }), {
          resizeWidth: 32,
          resizeQuality: "low"
        })
        bitmap.close()
        return upright(c.size)
      } catch {
        // Not a decodable JPEG at this offset — skip.
      }
    }
    // No candidate with a readable header decodes: decode the 6 biggest spans and keep the largest area.
    let best: { width: number; height: number } | null = null
    for (const c of spans.toSorted((a, b) => b.end - b.start - (a.end - a.start)).slice(0, 6)) {
      try {
        const bitmap = await createImageBitmap(new Blob([data.slice(c.start, c.end)], { type: "image/jpeg" }))
        const { width, height } = bitmap
        bitmap.close()
        if (!best || width * height > best.width * best.height) best = { width, height }
      } catch {
        // Not a decodable JPEG at this offset — skip.
      }
    }
    return best && upright(best)
  } catch {
    return null
  }
}

/**
 * Decode a RAW file to a URL the browser can display. By default only the embedded JPEG is used (fast and
 * worker-free), however small it is, and `sharp` says whether it is wide enough to be shown as is. With
 * `full`, a bigger picture is looked for first (the preview is the fallback).
 * @param file RAW file to decode.
 * @param opts `full` looks for a picture with more detail instead of settling for the preview.
 * @returns The preview URL and whether it is sharp, or `null` on failure.
 */
export const decodeRawImage = async (
  file: File,
  opts?: { full?: boolean }
): Promise<{ url: string; sharp: boolean } | null> => {
  try {
    const embedded = await extractEmbeddedPreview(file)
    const sharp = embedded !== null && embedded.width >= SHARP_PREVIEW_MIN_WIDTH

    if (opts?.full) {
      const full = await decodeFull(file, embedded?.width ?? 0)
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

// Thumbnails that need a libraw decode take turns, so a folder of them holds one file in memory at a time.
let sensorThumbnails: Promise<unknown> = Promise.resolve()

/**
 * RAW thumbnail for the filmstrip/grid: the largest embedded JPEG preview, re-encoded small. A RAW without one is
 * demosaiced by libraw (slow, one at a time, within the size limit of a full decode).
 * @param file RAW file to decode.
 * @returns A small preview URL (blob URL; the caller revokes it), or `null` if none was found.
 */
export const decodeRawThumbnail = async (file: File): Promise<string | null> => {
  const embedded = await extractEmbeddedPreview(file, RAW_THUMB_DIM, thumbWorkers)
  if (embedded) return embedded.url
  if (file.size > MAX_FULL_DECODE_BYTES) return null
  const decoded = sensorThumbnails.then(() => decodeWithLibRaw(file, RAW_THUMB_DIM)) // it never rejects
  sensorThumbnails = decoded
  return (await decoded)?.url ?? null
}

/**
 * A picture with more pixels than the preview shows. An embedded JPEG wider than the preview is re-read bigger (the
 * camera's own rendering, no demosaicing); otherwise libraw decodes the file.
 * @param file RAW file to decode.
 * @param embeddedWidth Width of the embedded JPEG, 0 when there is none.
 * @returns The URL, or `null` when nothing larger than the preview comes out.
 */
const decodeFull = async (file: File, embeddedWidth: number): Promise<string | null> => {
  if (embeddedWidth > MAX_PREVIEW_DIM) return (await extractEmbeddedPreview(file, MAX_FULL_DIM))?.url ?? null
  if (file.size > MAX_FULL_DECODE_BYTES) return null
  const decoded = await decodeWithLibRaw(file)
  if (!decoded) return null
  if (decoded.longSide > embeddedWidth) return decoded.url
  URL.revokeObjectURL(decoded.url)
  return null
}

/** A picture libraw produced, with its longest side in pixels. */
type LibRawPicture = { url: string; longSide: number } | null

/**
 * Demosaic the sensor data.
 * @param raw An opened LibRaw instance.
 * @param maxDim Longest side of the output, in pixels.
 * @returns The picture (LibRaw already stands it upright), or `null` if it cannot decode this file.
 */
const libRawSensor = async (raw: LibRaw, maxDim: number): Promise<LibRawPicture> => {
  try {
    const image = await withTimeout(raw.imageData(), LIBRAW_TIMEOUT_MS)
    const pixels = image?.data
    if (!(pixels instanceof Uint8Array) || pixels.length === 0 || checkIfAllWhite(pixels)) return null
    const url = rgbToDataUrl(pixels, image.width, image.height, maxDim)
    return url ? { url, longSide: Math.min(maxDim, Math.max(image.width, image.height)) } : null
  } catch {
    return null
  }
}

/**
 * The thumbnail LibRaw finds (a JPEG or a bitmap), for files whose sensor data it cannot decode.
 * @param raw An opened LibRaw instance.
 * @param maxDim Longest side of a bitmap's output, in pixels.
 * @returns The picture, or `null` if LibRaw has none.
 */
const libRawThumbnail = async (raw: LibRaw, maxDim: number): Promise<LibRawPicture> => {
  try {
    const thumb = await withTimeout(raw.thumbnailData(), LIBRAW_TIMEOUT_MS)
    const bytes = thumb?.data
    if (!thumb || !(bytes instanceof Uint8Array) || bytes.length === 0) return null
    const longSide = Math.max(thumb.width, thumb.height)
    // Most embedded thumbnails are a complete JPEG file.
    if (thumb.format === "jpeg" || (bytes[0] === 0xff && bytes[1] === 0xd8)) {
      // Copy into a fresh Uint8Array so the Blob part is ArrayBuffer-backed.
      return { url: URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "image/jpeg" })), longSide }
    }
    // Otherwise it's a raw RGB bitmap.
    const url = rgbToDataUrl(bytes, thumb.width, thumb.height, maxDim)
    return url ? { url, longSide } : null
  } catch {
    return null
  }
}

/**
 * A LibRaw instance with its own worker (`dispose` ends it, and the decoding threads with it).
 * @returns The instance.
 */
const openWorker = (): LibRaw => {
  const libraw = new LibRaw()
  // It settles every reply itself but does not listen for its worker failing to start or crashing.
  libraw.worker.onerror = () => libraw.dispose()
  return libraw
}

/** A DNG expansion that takes longer is given up and its worker ended. */
const EXPAND_TIMEOUT_MS = 30_000
const expandWorkers = createWorkerPool<File, ArrayBuffer | null>(
  1,
  () => new Worker(new URL("./dng-expand.worker.ts", import.meta.url), { type: "module" }),
  EXPAND_TIMEOUT_MS
)

/**
 * The bytes to hand LibRaw: the file, or for a DNG it cannot decode (JPEG XL, VC-5) an uncompressed copy made in a
 * worker. When that fails the file goes as it is, and LibRaw's thumbnail may still come out.
 * @param file RAW file.
 * @returns The bytes.
 */
const librawBytes = async (file: File): Promise<ArrayBuffer> => {
  const buffer = await file.arrayBuffer()
  if (!needsExpansion(buffer)) return buffer
  const expanded = await expandWorkers(file)
  return expanded instanceof ArrayBuffer ? expanded : buffer
}

/**
 * Decode a RAW with LibRaw: the sensor data, or LibRaw's thumbnail when that cannot be decoded. The sensor goes
 * first: it is the larger picture, and a thumbnail call that never answers would hold up every call after it.
 * @param file RAW file to decode.
 * @param maxDim Longest side of the output, in pixels.
 * @returns The picture, or `null` on failure.
 */
const decodeWithLibRaw = async (file: File, maxDim = MAX_FULL_DIM): Promise<LibRawPicture> => {
  let raw: LibRaw | null = null
  try {
    const data = await librawBytes(file)
    const libraw = (raw = openWorker())

    // The buffer is transferred to the worker, not copied.
    await withTimeout(
      libraw.open(new Uint8Array(data), {
        useCameraWb: true,
        userQual: 3, // AHD interpolation
        halfSize: true, // half-res is fast & memory-safe
        outputColor: 1, // sRGB
        outputBps: 8,
        noAutoBright: false
      }),
      LIBRAW_TIMEOUT_MS
    )
    return (await libRawSensor(libraw, maxDim)) ?? (await libRawThumbnail(libraw, maxDim))
  } catch {
    return null
  } finally {
    // One worker per instance: end it so decoding many RAW files doesn't accumulate workers.
    raw?.dispose()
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

/**
 * Decode one candidate to a bounded JPEG data URL on the main thread, for a browser without OffscreenCanvas: the
 * browser downsizes while decoding and a canvas encodes.
 * @param blob The candidate bytes.
 * @param size The frame size read from its header.
 * @param maxDim Longest side of the output, in pixels.
 * @param orientation EXIF orientation (1-8) to stand the picture upright with.
 * @returns The preview URL, or `null` if the candidate does not decode or encode.
 */
const decodeScaledToDataUrl = async (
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
      landscape ? { resizeWidth: side, resizeQuality: "low" } : { resizeHeight: side, resizeQuality: "low" }
    )
    return bitmapToDataUrl(bitmap, maxDim, orientation)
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

// Embedded previews are decoded in workers (the main thread stays free for the viewer): up to 3 for the photo in view
// and its neighbours, up to 2 for the small thumbnails.
const createPreviewPool = (max: number) => {
  const run = createWorkerPool<PreviewRequest, ScaledPreview>(
    max,
    () => new Worker(new URL("./raw-preview.worker.ts", import.meta.url), { type: "module" })
  )
  return (file: File, maxDim: number) => run({ file, maxDim })
}
const previewWorkers = createPreviewPool(3)
const thumbWorkers = createPreviewPool(2)

/**
 * The same as `extractEmbeddedPreview` on the main thread, for files and browsers the fast path cannot take: no
 * OffscreenCanvas, no createImageBitmap, or no candidate with a readable header.
 * @param file RAW file to scan.
 * @param maxDim Longest side of the output, in pixels.
 * @returns The preview URL (a blob URL, or a data URL), or `null`.
 */
const extractEmbeddedPreviewSlow = async (
  file: File,
  maxDim: number
): Promise<{ url: string; width: number } | null> => {
  try {
    const data = new Uint8Array(await file.arrayBuffer())
    const spans = jpegSpans(data)
    if (spans.length === 0) return null
    const bySpan = [...spans].sort((a, b) => b.end - b.start - (a.end - a.start))

    if (typeof createImageBitmap !== "function") {
      // No validation available — trust the largest candidate.
      const c = bySpan[0]
      const blob = new Blob([data.slice(c.start, c.end)], { type: "image/jpeg" })
      return { url: URL.createObjectURL(blob), width: Number.MAX_SAFE_INTEGER }
    }

    const sized = sizedCandidates(data, bySpan)
    const orientation = readTiffOrientation(data)
    if (sized.length === 0) return decodeWidest(data, bySpan, maxDim, orientation)

    for (const c of sized) {
      const url = await decodeScaledToDataUrl(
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
 * Find the embedded JPEG previews in a RAW file and return the widest one that decodes, re-encoded to at most
 * `maxDim` px. Candidates run from a SOI marker (0xFFD8FF) to the next SOI (or end of file); the decoder finds
 * the real EOI itself, so the preview is never truncated by a hand-rolled EOI scan (Sony ARW). Candidates are
 * ranked by the size in their JPEG header, so sensor data that merely starts with FF D8 FF is never decoded and
 * only the winner is decoded. That runs in a worker; without one it runs here, and files with no readable header
 * fall back to decoding the largest spans.
 * @param file RAW file to scan.
 * @param maxDim Longest side of the output, in pixels.
 * @param workers The pool to decode in.
 * @returns The preview URL (a blob URL, or a data URL on the fallbacks) with the original preview width, or `null`.
 */
const extractEmbeddedPreview = async (
  file: File,
  maxDim = MAX_PREVIEW_DIM,
  workers = previewWorkers
): Promise<{ url: string; width: number } | null> => {
  const fromWorker = await workers(file, maxDim)
  const preview = fromWorker === "unsupported" ? await scaledPreviewBlob(file, maxDim) : fromWorker
  if (preview === "unsupported") return extractEmbeddedPreviewSlow(file, maxDim)
  return preview && { url: URL.createObjectURL(preview.blob), width: preview.width }
}

/**
 * Convert RGB(A)/grayscale pixel data to a data URL via Canvas, at most `maxDim` px long.
 * @param pixelData RGB, RGBA, or grayscale samples.
 * @param width Image width in pixels.
 * @param height Image height in pixels.
 * @param maxDim Longest side of the output, in pixels.
 * @returns A data URL, or `null` if the canvas is unavailable.
 */
const rgbToDataUrl = (pixelData: Uint8Array, width: number, height: number, maxDim: number): string | null => {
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
    // halfSize does not shrink an already demosaiced file (a 48 MP ProRAW comes out whole), so bound it here.
    const scale = Math.min(1, maxDim / Math.max(width, height))
    if (scale === 1) return canvas.toDataURL("image/jpeg", 0.92)
    const small = document.createElement("canvas")
    small.width = Math.max(1, Math.round(width * scale))
    small.height = Math.max(1, Math.round(height * scale))
    const smallCtx = small.getContext("2d")
    if (!smallCtx) return null
    smallCtx.drawImage(canvas, 0, 0, small.width, small.height)
    return small.toDataURL("image/jpeg", 0.92)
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
