// The browser's store of recent projects (IndexedDB), as the engine's record store. Directory handles are
// structured-cloneable, so they are stored as they are. Database and store names are kept so existing data opens.
import type { RecordStorePort } from "@/core/ports"

const DB_NAME = "nata-recent-projects"
const STORE = "projects"

// A DOMException is an Error in browsers; this keeps the rejection reason an Error whatever the request reports.
const asError = (error: unknown): Error => (error instanceof Error ? error : new Error("IndexedDB request failed"))

const openDb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(asError(request.error))
  })

/**
 * Runs `work` in one transaction and resolves with its result once the transaction commits.
 * @param mode Transaction mode.
 * @param work Issues the store requests; returns the one whose result is wanted.
 * @returns That request's result.
 */
const withStore = async <T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> => {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const request = work(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(request.result)
      tx.onerror = () => reject(asError(tx.error))
      tx.onabort = () => reject(asError(tx.error))
    })
  } finally {
    db.close()
  }
}

/** Recent projects in IndexedDB (database `nata-recent-projects`, store `projects`, key path `id`). */
export const browserRecents: RecordStorePort = {
  list: () => withStore("readonly", store => store.getAll() as IDBRequest<{ id: string }[]>),
  // At most 30 records, so a lookup in the list is as good as a second kind of request.
  get: async id => (await browserRecents.list()).find(r => r.id === id),
  put: async record => {
    await withStore("readwrite", store => store.put(record))
  },
  delete: async id => {
    await withStore("readwrite", store => store.delete(id))
  }
}
