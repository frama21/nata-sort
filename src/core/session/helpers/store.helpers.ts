// A tiny store for the session: plain immutable state, `set`, coalesced notifications, and `watch` (what a React
// effect did: run something after a state change when some fields changed). No framework, no DOM.
import type { Store, Watcher } from "../types/index.ts"

/**
 * Makes a store.
 * @param initial - The first state.
 * @returns The store.
 */
export const createStore = <S extends object>(initial: S): Store<S> => {
  let state = initial
  let scheduled = false
  const listeners = new Set<() => void>()
  const watchers: Watcher<S>[] = []

  // A watcher may `set` (a value derived from another): the watchers then run again on the new state, and the
  // listeners are told once, after the state has settled.
  const flush = () => {
    do {
      scheduled = false
      for (const w of watchers) {
        const next = w.deps(state)
        if (w.last.length === next.length && w.last.every((v, i) => Object.is(v, next[i]))) continue
        w.last = next
        w.cleanup?.()
        w.cleanup = w.run(state) ?? undefined
      }
    } while (scheduled)
    for (const listener of [...listeners]) listener() // NOSONAR: iterate a copy, a listener may unsubscribe while they run
  }

  return {
    get: () => state,
    set: patch => {
      const part = typeof patch === "function" ? patch(state) : patch
      const keys = Object.keys(part) as (keyof S)[]
      if (keys.every(k => Object.is(state[k], part[k]))) return
      state = { ...state, ...part }
      if (scheduled) return
      scheduled = true
      queueMicrotask(() => scheduled && flush())
    },
    subscribe: listener => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    watch: (deps, run) => {
      watchers.push({ deps, run, last: deps(state), cleanup: undefined })
    },
    flush: () => {
      if (scheduled) flush()
    },
    dispose: () => {
      for (const w of watchers) {
        w.cleanup?.()
        w.cleanup = undefined
      }
    }
  }
}
