import { vi } from "bun:test"

/** Retries `check` until it stops throwing and returns what it returned (what `vi.waitFor` did). */
export async function waitUntil<T>(
  check: () => T | Promise<T>,
  options: { timeout?: number; interval?: number } = {}
): Promise<T> {
  const { timeout = 1000, interval = 50 } = options
  const end = Date.now() + timeout
  for (;;) {
    try {
      return await check()
    } catch (error) {
      if (Date.now() >= end) throw error
      await new Promise(resolve => setTimeout(resolve, interval))
    }
  }
}

/**
 * Moves the fake clock forward by `ms`, one millisecond at a time with a turn of the event loop after each step that
 * fired or set a timer, so promise chains between timers run as they would in real time (what
 * `vi.advanceTimersByTimeAsync` did). Bun's own `advanceTimersByTime` fires everything due in one go.
 */
export async function advanceTimers(ms: number): Promise<void> {
  const turn = () => new Promise(resolve => setImmediate(resolve))
  await turn()
  for (let left = ms; left > 0; left--) {
    const before = vi.getTimerCount()
    if (before === 0) {
      vi.advanceTimersByTime(left)
      break
    }
    vi.advanceTimersByTime(1)
    if (vi.getTimerCount() !== before) await turn()
  }
  await turn()
}
