import { engineThumbnail } from "./video-info"

/** Longest side of a thumbnail, the same as the RAW thumbnails. */
const MAX_SIDE = 512
/** A file whose events never come must not block the queue. */
const TIME_LIMIT_MS = 10_000
/** Mean brightness (0-255) under which a frame tells the user nothing (fade-ins, lens still covered). */
const NEARLY_BLACK = 20

/** One drawn frame and how bright it is. */
interface Frame {
  canvas: HTMLCanvasElement
  light: number
}

/** Video decoders and their memory are limited, above all on phones: one file at a time. */
let queue: Promise<unknown> = Promise.resolve()

/**
 * Draws the current frame, scaled down. The element has already applied the rotation of phone videos.
 * @param video A video that has a frame ready.
 * @returns The frame.
 */
function drawFrame(video: HTMLVideoElement): Frame {
  const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(video.videoWidth * scale)
  canvas.height = Math.round(video.videoHeight * scale)
  const context = canvas.getContext("2d")!
  context.drawImage(video, 0, 0, canvas.width, canvas.height)
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
  let sum = 0
  for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2]
  return { canvas, light: sum / ((data.length / 4) * 3) }
}

/**
 * Decodes one file into a thumbnail and releases the decoder, however it ends.
 * @param file The video file.
 * @returns A blob URL, or `null`; it never rejects, so the queue goes on.
 */
async function grab(file: File): Promise<string | null> {
  const video = document.createElement("video")
  const listeners = new AbortController()
  const { signal } = listeners
  let source = ""
  let timer: ReturnType<typeof setTimeout> | undefined
  // Rejects when the browser gives up or takes too long; every wait below races against it.
  const failed = new Promise<never>((_, reject) => {
    video.addEventListener("error", () => reject(new Error("cannot play")), { signal })
    timer = setTimeout(() => reject(new Error("timed out")), TIME_LIMIT_MS)
  })
  failed.catch(() => {})
  const next = (name: string) =>
    Promise.race([new Promise(done => video.addEventListener(name, done, { once: true, signal })), failed])
  const seek = async (time: number) => {
    const seeked = next("seeked")
    video.currentTime = time
    await seeked
    return drawFrame(video)
  }

  try {
    video.muted = true
    video.preload = "auto"
    video.playsInline = true
    const loaded = next("loadeddata")
    source = URL.createObjectURL(file)
    video.src = source
    await loaded
    if (!video.videoWidth) return null // audio only, or a picture codec the browser does not know

    // Some recordings report Infinity, 0 or NaN: then seek a little way in and let the browser clamp.
    const length = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0
    let frame = await seek(length ? Math.min(length * 0.1, 3) : 1)
    if (frame.light < NEARLY_BLACK) {
      // A second try that fails still leaves the first frame.
      const later = await seek(length ? Math.min(length * 0.5, 10) : 3).catch(() => frame)
      if (later.light > frame.light) frame = later
    }
    const { canvas } = frame
    // Not raced against `failed`: it may have lost the second try, and `toBlob` always calls back.
    const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, "image/jpeg", 0.8))
    return blob && URL.createObjectURL(blob)
  } catch {
    return null
  } finally {
    clearTimeout(timer)
    listeners.abort()
    video.removeAttribute("src")
    video.load() // without a source this releases the decoder
    if (source) URL.revokeObjectURL(source)
  }
}

/**
 * A small JPEG of one frame of a video, for the thumbnail strip and grid. The browser decodes it when it can, the app's
 * engine otherwise. Calls run one after another.
 * @param file The video file.
 * @returns A blob URL the caller revokes, or `null` when neither can decode a frame.
 */
export const videoThumbnail = (file: File): Promise<string | null> => {
  const result = queue.then(async () => (await grab(file)) ?? engineThumbnail(file))
  queue = result
  return result
}
