// HEIC, TIFF and JPEG 2000 for the DecoderPort: the work is done in image-decode.worker.ts.
import type { ImageAnswer, ImageFormat, ImageRequest } from "./image-decode.worker"
import { MAX_FILE_BYTES } from "./decoded-image"
import { createWorkerPool } from "./worker-pool"

const THUMB_DIM = 512
const PREVIEW_DIM = 2048
const FULL_DIM = 4096
/** A decode that takes longer is given up and its worker ended. */
const TIME_LIMIT_MS = 30_000

// Two workers, one image each: a big file takes hundreds of MB while it decodes.
const pool = createWorkerPool<ImageRequest, ImageAnswer>(
  2,
  () => new Worker(new URL("./image-decode.worker.ts", import.meta.url), { type: "module" }),
  TIME_LIMIT_MS
)

/**
 * Ask a worker.
 * @param request File, format and size.
 * @param urgent True for what the user is looking at, which passes the waiting tiles.
 * @returns The answer, `null` also when there is no worker to ask or the file is too big to read.
 */
const ask = async (request: ImageRequest, urgent: boolean): Promise<ImageAnswer> => {
  if (request.file.size > MAX_FILE_BYTES) return null
  const answer = await pool(request, urgent)
  return answer === "unsupported" ? null : answer
}

/**
 * The answer's JPEG, when it has one.
 * @param answer What the worker said.
 * @returns It, or `undefined`.
 */
const jpeg = (answer: ImageAnswer): Blob | undefined => (answer && "blob" in answer ? answer.blob : undefined)

/**
 * A preview of the file as a JPEG.
 * @param file The file.
 * @param format Its decoder.
 * @param opts `full` asks for more detail, for zooming.
 * @returns A blob URL (the caller revokes it), `"unsupported"` when this device cannot decode the file's codec, or
 * `null`.
 */
export const decodeImage = async (
  file: File,
  format: ImageFormat,
  opts?: { full?: boolean }
): Promise<{ url: string; sharp: boolean } | "unsupported" | null> => {
  const answer = await ask({ file, format, maxDim: opts?.full ? FULL_DIM : PREVIEW_DIM }, true)
  if (answer && "unsupported" in answer) return "unsupported"
  const blob = jpeg(answer)
  return blob ? { url: URL.createObjectURL(blob), sharp: true } : null
}

/**
 * A small preview for the grid and filmstrip.
 * @param file The file.
 * @param format Its decoder.
 * @returns A blob URL (the caller revokes it), or `null`.
 */
export const imageThumbnail = async (file: File, format: ImageFormat): Promise<string | null> => {
  const blob = jpeg(await ask({ file, format, maxDim: THUMB_DIM }, false))
  return blob ? URL.createObjectURL(blob) : null
}

/**
 * The upright size of the original, from its header.
 * @param file The file.
 * @param format Its decoder.
 * @returns The size, or `null`.
 */
export const imageDimensions = async (
  file: File,
  format: ImageFormat
): Promise<{ width: number; height: number } | null> => {
  const answer = await ask({ file, format, maxDim: 0 }, true)
  return answer && "width" in answer ? { width: answer.width, height: answer.height } : null
}
