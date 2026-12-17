// A small in-memory `indexedDB` for the services that keep one object store (recent projects). It runs the requests at
// once and fires the callbacks on a later microtask, which is all those services rely on.
import { stubGlobal } from "./globals"

/** What a test can inspect or break. */
export interface FakeIndexedDb {
  /** Records by object store name, keyed by the store's key path. */
  stores: Map<string, Map<string, unknown>>
  /** How many connections were opened and closed. */
  opened: number
  closed: number
  /** Set to make the next opens or transactions fail. */
  failOpen?: Error
  failTransaction?: "error" | "abort"
}

interface FakeTransaction {
  objectStore: () => unknown
  error?: Error
  oncomplete?: () => void
  onerror?: () => void
  onabort?: () => void
}

interface FakeOpenRequest {
  result?: unknown
  error?: Error
  onupgradeneeded?: () => void
  onsuccess?: () => void
  onerror?: () => void
}

/**
 * Installs the fake as `globalThis.indexedDB` (put back by `unstubAllGlobals`).
 * @returns The state of the fake database.
 */
export function installFakeIndexedDb(): FakeIndexedDb {
  const state: FakeIndexedDb = { stores: new Map(), opened: 0, closed: 0 }
  const keyPaths = new Map<string, string>()

  const makeStore = (name: string) => {
    const records = state.stores.get(name)!
    const keyPath = keyPaths.get(name)!
    return {
      getAll: () => ({ result: [...records.values()] }),
      put: (record: Record<string, unknown>) => {
        records.set(record[keyPath] as string, record)
        return { result: record[keyPath] }
      },
      delete: (key: string) => {
        records.delete(key)
        return { result: undefined }
      }
    }
  }

  const db = {
    createObjectStore: (name: string, options: { keyPath: string }) => {
      state.stores.set(name, new Map())
      keyPaths.set(name, options.keyPath)
    },
    transaction: (name: string) => {
      const tx: FakeTransaction = { objectStore: () => makeStore(name) }
      queueMicrotask(() => {
        if (state.failTransaction === "error") {
          tx.error = new Error("transaction failed")
          tx.onerror?.()
        } else if (state.failTransaction === "abort") {
          tx.error = new Error("transaction aborted")
          tx.onabort?.()
        } else tx.oncomplete?.()
      })
      return tx
    },
    close: () => void state.closed++
  }

  stubGlobal("indexedDB", {
    open: () => {
      const request: FakeOpenRequest = {}
      queueMicrotask(() => {
        if (state.failOpen) {
          request.error = state.failOpen
          request.onerror?.()
          return
        }
        state.opened++
        request.result = db
        if (state.stores.size === 0) request.onupgradeneeded?.()
        request.onsuccess?.()
      })
      return request
    }
  })
  return state
}
