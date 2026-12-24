const loaded = new Map<string, Promise<ArrayBuffer>>()

/**
 * The bytes of one of the app's own WebAssembly files, fetched once per worker. Each image gets a fresh module
 * instance from them, which is what gives its memory back.
 * @param url Where the file is served (from a Vite `?url` import).
 * @returns The bytes.
 */
export const wasmBinary = (url: string): Promise<ArrayBuffer> => {
  let bytes = loaded.get(url)
  if (!bytes) {
    bytes = fetch(url).then(response => {
      if (!response.ok) throw new Error("decoder missing")
      return response.arrayBuffer()
    })
    bytes.catch(() => loaded.delete(url)) // a failed load is tried again with the next image
    loaded.set(url, bytes)
  }
  return bytes
}
