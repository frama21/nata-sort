// A tiny in-memory folder that can also list its entries (the shared `MemoryDirectoryHandle` cannot), enough for
// the file operations. Not a test file; named uniquely for the files engine.
import type { FolderPort } from "../../../../ports/folder.types"

export interface FakeDir {
  kind: "directory"
  name: string
  files: Map<string, File>
  dirs: Map<string, FakeDir>
  getFileHandle: (name: string, opts?: { create?: boolean }) => Promise<unknown>
  getDirectoryHandle: (name: string, opts?: { create?: boolean }) => Promise<FakeDir>
  values: () => AsyncGenerator<unknown>
  removeEntry: (name: string) => Promise<void>
}

const notFound = () => new DOMException("not found", "NotFoundError")

const fileHandle = (dir: FakeDir, name: string) => ({
  kind: "file" as const,
  name,
  getFile: async () => {
    const file = dir.files.get(name)
    if (!file) throw notFound()
    return file
  },
  createWritable: async () => {
    let data: BlobPart = ""
    return {
      write: async (chunk: BlobPart) => {
        data = chunk
      },
      close: async () => {
        dir.files.set(name, new File([data], name))
      }
    }
  }
})

export const makeDir = (name = "root"): FakeDir => {
  const dir: FakeDir = {
    kind: "directory",
    name,
    files: new Map(),
    dirs: new Map(),
    getFileHandle: async (n, opts) => {
      if (!dir.files.has(n)) {
        if (!opts?.create) throw notFound()
        dir.files.set(n, new File([], n))
      }
      return fileHandle(dir, n)
    },
    getDirectoryHandle: async (n, opts) => {
      let sub = dir.dirs.get(n)
      if (!sub) {
        if (!opts?.create) throw notFound()
        sub = makeDir(n)
        dir.dirs.set(n, sub)
      }
      return sub
    },
    async *values() {
      for (const n of [...dir.files.keys()]) yield fileHandle(dir, n)
      yield* [...dir.dirs.values()]
    },
    removeEntry: async n => {
      if (dir.files.delete(n)) return
      const sub = dir.dirs.get(n)
      if (!sub) throw notFound()
      if (sub.files.size + sub.dirs.size > 0) throw new DOMException("not empty", "InvalidModificationError")
      dir.dirs.delete(n)
    }
  }
  return dir
}

export const asHandle = (dir: FakeDir) => dir as unknown as FolderPort

/** A file of `size` bytes whose content depends on `seed`. */
export const bytes = (size: number, seed: number, name = "f.jpg") => {
  const b = new Uint8Array(size)
  for (let i = 0; i < size; i++) b[i] = (i * 31 + seed * 7 + (i >> 8)) & 255
  return new File([b], name)
}
