/**
 * A few workers that run slow decodes off the main thread, made when first needed and kept for the next job. A job
 * waits for a free worker when `max` are busy.
 * @param max How many workers may run at once.
 * @param spawn Makes one worker (the caller writes the `new Worker(new URL(...))` the bundler looks for).
 * @param timeLimitMs For work the main thread cannot take over: a worker that takes longer is ended, and one that
 * fails or times out is replaced. Without it, one failure means workers do not work here and every later job is
 * `"unsupported"` at once, so the caller does it itself.
 * @returns A function that runs a job (`urgent` ones go to the front of the queue), answering `"unsupported"` when no
 * worker could do it.
 */
export const createWorkerPool = <Job, Answer>(max: number, spawn: () => Worker, timeLimitMs?: number) => {
  const idle: Worker[] = []
  const waiting: (() => void)[] = []
  let made = 0
  let broken = false // a worker did not start (no support, or the policy forbids it)

  const acquire = async (urgent: boolean): Promise<Worker | null> => {
    if (broken || typeof Worker !== "function") return null
    const free = idle.pop()
    if (free) return free
    if (made < max) {
      made++
      try {
        return spawn()
      } catch {
        made--
        broken = true
        return null
      }
    }
    await new Promise<void>(resolve => (urgent ? waiting.unshift(resolve) : waiting.push(resolve)))
    return acquire(urgent)
  }

  return async (job: Job, urgent = false): Promise<Answer | "unsupported"> => {
    const worker = await acquire(urgent)
    if (!worker) {
      waiting.shift()?.() // the others waiting would get none either
      return "unsupported"
    }
    return new Promise<Answer | "unsupported">(resolve => {
      let timer: ReturnType<typeof setTimeout> | undefined
      const done = (keep: boolean, result: Answer | "unsupported") => {
        clearTimeout(timer)
        if (keep) idle.push(worker)
        else {
          worker.terminate()
          made--
          broken = timeLimitMs === undefined
        }
        waiting.shift()?.()
        resolve(result)
      }
      worker.onmessage = ({ data }: MessageEvent<Answer>) => done(true, data)
      worker.onerror = () => done(false, "unsupported")
      if (timeLimitMs !== undefined) timer = setTimeout(() => done(false, "unsupported"), timeLimitMs)
      worker.postMessage(job)
    })
  }
}
