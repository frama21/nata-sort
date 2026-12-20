// A small asynchronous record store (IndexedDB in the browser). Records are kept as they are, handles included.

/** Stores records that have a string `id`. */
export interface RecordStorePort<T extends { id: string } = { id: string }> {
  list(): Promise<T[]>
  get(id: string): Promise<T | undefined>
  put(record: T): Promise<void>
  delete(id: string): Promise<void>
}
