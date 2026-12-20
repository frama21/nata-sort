import type { ScaledPreview } from "./raw-embedded"
import type { PreviewRequest } from "./raw-preview.worker"

/**
 * A few workers that decode RAW previews off the main thread, made when first needed and kept for the next job.
 * Asking for a preview waits for a free worker when `max` are busy.
 * @param max How many workers may run at once.
 * @returns A function that previews a file in a worker, or answers `"unsupported"` when there are no workers (or one
 * failed to start), so the caller decodes on the main thread instead.
 */
export const createPreviewPool = (max: number) => {
  const idle: Worker[] = []
  const waiting: (() => void)[] = []
  let made = 0
  let broken = false // a worker did not start (no support, or the policy forbids it): every later job stays on the main thread

  const acquire = async (): Promise<Worker | null> => {
    if (broken || typeof Worker !== "function") return null
    const free = idle.pop()
    if (free) return free
    if (made < max) {
      made++
      try {
        return new Worker(new URL("./raw-preview.worker.ts", import.meta.url), { type: "module" })
      } catch {
        made--
        broken = true
        return null
      }
    }
    await new Promise<void>(resolve => waiting.push(resolve))
    return acquire()
  }

  return async (file: File, maxDim: number): Promise<ScaledPreview> => {
    const worker = await acquire()
    if (!worker) return "unsupported"
    return new Promise<ScaledPreview>(resolve => {
      const done = (keep: boolean, result: ScaledPreview) => {
        if (keep) idle.push(worker)
        else {
          worker.terminate()
          made--
          broken = true
        }
        waiting.shift()?.()
        resolve(result)
      }
      worker.onmessage = ({ data }: MessageEvent<ScaledPreview>) => done(true, data)
      worker.onerror = () => done(false, "unsupported")
      worker.postMessage({ file, maxDim } satisfies PreviewRequest)
    })
  }
}
