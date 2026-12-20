import type { KeyValuePort } from "../types/index.ts"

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
