// The small ports: a place for a few strings, nothing more. More small ports (recent projects, the bridge's
// transport) join here when the code that uses them moves into the engine.

/** Synchronous string storage; `localStorage` in the browser, a map in tests. */
export interface KeyValuePort {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/**
 * A key-value port that keeps everything in memory.
 * @returns A fresh store.
 */
export const memoryKeyValue = (): KeyValuePort => {
  const items = new Map<string, string>()
  return {
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value)
    },
    removeItem: key => {
      items.delete(key)
    }
  }
}
