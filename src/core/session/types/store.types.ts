/** A watcher: runs `run` after a flush when any of `deps(state)` changed; what `run` returns is called before the next run. */
export interface Watcher<S> {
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
