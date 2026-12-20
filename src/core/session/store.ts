// A tiny store for the session: plain immutable state, `set`, coalesced notifications, and `watch` (what a React
// effect did: run something after a state change when some fields changed). No framework, no DOM.

/** A watcher: runs `run` after a flush when any of `deps(state)` changed; what `run` returns is called before the next run. */
interface Watcher<S> {
  deps: (state: S) => readonly unknown[]
  run: (state: S) => void | (() => void)
  last: readonly unknown[]
  cleanup: (() => void) | undefined
}

export interface Store<S> {
  get(): S
  /** Merges a partial (or the partial a function of the current state returns); a partial that changes nothing is dropped. */
  set(patch: Partial<S> | ((state: S) => Partial<S>)): void
  /** Calls `listener` once per flush (never once per `set`). Returns the way to stop. */
  subscribe(listener: () => void): () => void
  /**
   * Runs `run(state)` after a flush when the values `deps(state)` returns differ (`Object.is`, element by element)
   * from those of its last run, like the dependency list of an effect. `run` may return a cleanup, called before the
   * next run and by `dispose`. It does not run for the state it was registered with.
   */
  watch(deps: (state: S) => readonly unknown[], run: (state: S) => void | (() => void)): void
  /** Runs the pending flush now (watchers first, then listeners) instead of at the end of the tick. */
  flush(): void
  /** Calls the cleanups of the watchers. */
  dispose(): void
}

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
    for (const listener of [...listeners]) listener()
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
