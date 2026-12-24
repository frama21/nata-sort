// Headers and thumbnail pictures of videos, from a small pool of video workers.
import type { VideoFacts } from "@/core/ports"
import type { InfoAnswer, ThumbnailAnswer, VideoRequest } from "./video-protocol.types"
import { createWorkerPool } from "./worker-pool"

/** A broken file must not hold its worker. */
const TIME_LIMIT_MS = 20_000
/** Without a job for this long, the workers are ended. */
export const IDLE_MS = 5_000

/**
 * A worker of the video engine.
 * @returns The worker.
 */
export const spawnVideoWorker = (): Worker =>
  new Worker(new URL("./video.worker.ts", import.meta.url), { type: "module" })

type Pool = ReturnType<typeof createWorkerPool<VideoRequest, InfoAnswer | ThumbnailAnswer>>

// An idle worker keeps the engine's memory (64 MB and more), so the pool is ended when there is nothing left to read.
let pool: Pool | null = null
let workers: Worker[] = []
let running = 0
let idle: ReturnType<typeof setTimeout> | undefined

const run = async (job: VideoRequest) => {
  clearTimeout(idle)
  pool ??= createWorkerPool(
    2,
    () => {
      const worker = spawnVideoWorker()
      workers.push(worker)
      return worker
    },
    TIME_LIMIT_MS
  )
  running++
  try {
    return await pool(job)
  } finally {
    if (--running === 0)
      idle = setTimeout(() => {
        for (const worker of workers) worker.terminate()
        workers = []
        pool = null
      }, IDLE_MS)
  }
}

/**
 * What a video's headers say.
 * @param file The video file.
 * @returns The facts, or null when the engine cannot open it.
 */
export const videoInfo = async (file: File): Promise<VideoFacts | null> => {
  const answer = await run({ op: "info", file })
  return answer !== "unsupported" && "facts" in answer ? answer.facts : null
}

/**
 * One picture of a video as a JPEG, decoded by the engine.
 * @param file The video file.
 * @returns A blob URL the caller revokes, or null.
 */
export const engineThumbnail = async (file: File): Promise<string | null> => {
  const answer = await run({ op: "thumbnail", file })
  return answer !== "unsupported" && "blob" in answer && answer.blob ? URL.createObjectURL(answer.blob) : null
}
