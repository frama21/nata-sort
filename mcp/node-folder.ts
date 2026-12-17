// The engine's `FolderPort` over `node:fs` (src/core/ports/folder.types.ts): "NATA without a tab" reaches a project
// folder the way the tab does through its File System Access handle, so one catalog writer serves both. The
// errors and the write model follow the browser's: a `DOMException` named `NotFoundError`, `TypeMismatchError`
// or `InvalidModificationError`, a `TypeError` for a name that is not one plain entry name, and a writer that
// fills a temporary sibling file and swaps it in on `close()`, so a crash never leaves half a file.
// Symlinks are never followed (they list as nothing and open as a kind mismatch), so a folder cannot reach
// outside its root through one. Imports use `.ts` extensions so Node can run this file.
import { randomUUID } from "node:crypto"
import { openAsBlob } from "node:fs"
import { copyFile, lstat, mkdir, open, readdir, realpath, rename, rm, rmdir } from "node:fs/promises"
import { basename, dirname, join } from "node:path"

import type { FileHandlePort, FileWriter, FolderPort } from "../src/core/ports/folder.types.ts"

type Data = Parameters<FileWriter["write"]>[0]

const code = (err: unknown) => (err as NodeJS.ErrnoException).code
const notFound = (name: string) => new DOMException(`"${name}" was not found`, "NotFoundError")
const mismatch = (name: string) => new DOMException(`"${name}" is not of that kind`, "TypeMismatchError")

// Turns the OS's "no such entry" into the browser's error; any other failure is passed on as it is.
const orNotFound = (name: string) => (err: unknown) => {
  throw code(err) === "ENOENT" ? notFound(name) : err
}

// One plain entry name, as the browser requires: never a path, never `.` or `..`.
const entryName = (name: string): string => {
  if (!name || name === "." || name === ".." || /[\\/]/.test(name) || name.includes("\0"))
    throw new TypeError(`"${name}" is not a valid entry name`)
  return name
}

// What is at a path, not following a symlink (`other`); null when nothing is.
const kindOf = async (path: string): Promise<"file" | "directory" | "other" | null> => {
  try {
    const info = await lstat(path)
    return info.isFile() ? "file" : info.isDirectory() ? "directory" : "other"
  } catch (err) {
    if (code(err) === "ENOENT" || code(err) === "ENOTDIR") return null
    throw err
  }
}

const bytesOf = async (data: Data): Promise<Uint8Array> => {
  if (typeof data === "string") return Buffer.from(data)
  if (data instanceof Blob) return new Uint8Array(await data.arrayBuffer())
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
  return new Uint8Array(data)
}

// What each handle points at, to answer `isSameEntry` for handles made here (a handle of anything else is never the same).
const places = new WeakMap<object, { path: string }>()

const sameEntry = async (ref: { path: string }, other: unknown): Promise<boolean> => {
  const theirs = typeof other === "object" && other !== null ? places.get(other) : undefined
  if (!theirs) return false
  try {
    return (await realpath(ref.path)) === (await realpath(theirs.path))
  } catch {
    return false // one of them is gone
  }
}

const fileHandle = (path: string): FileHandlePort => {
  const ref = { path }
  const handle: FileHandlePort = {
    kind: "file",
    name: basename(path),
    async getFile() {
      // Lazy: a big photo is read only where it is asked for (the fingerprint takes three 64 KB samples).
      const [info, blob] = await Promise.all([lstat(path), openAsBlob(path)]).catch(orNotFound(handle.name))
      return new File([blob], handle.name, { lastModified: info.mtimeMs })
    },
    async createWritable(options) {
      const tmp = `${path}.${randomUUID()}.tmp`
      if (options?.keepExistingData) await copyFile(path, tmp).catch(orNotFound(handle.name))
      const out = await open(tmp, options?.keepExistingData ? "r+" : "w")
      let at = 0 // the cursor: a writer that keeps the data starts at 0 and overwrites, as the browser's does
      return {
        async write(data) {
          const bytes = await bytesOf(data)
          for (let done = 0; done < bytes.length;)
            done += (await out.write(bytes, done, bytes.length - done, at + done)).bytesWritten
          at += bytes.length
        },
        // The browser's writer has abort() too: drop what was written and release the file, leaving the target alone.
        async abort() {
          await out.close()
          await rm(tmp, { force: true })
        },
        async close() {
          await out.close()
          try {
            await rename(tmp, path)
          } catch (err) {
            await rm(tmp, { force: true })
            throw err
          }
        }
      }
    },
    isSameEntry: other => sameEntry(ref, other)
  }
  places.set(handle, ref)
  return handle
}

/**
 * A folder on disk as the engine's `FolderPort`.
 * @param absPath The absolute path of the folder (the caller resolves it; this never leaves it).
 * @returns The folder.
 */
export const nodeFolder = (absPath: string): FolderPort => {
  const ref = { path: absPath }
  const folder: FolderPort = {
    kind: "directory",
    get name() {
      return basename(ref.path)
    },
    async getFileHandle(name, options) {
      const path = join(ref.path, entryName(name))
      const kind = await kindOf(path)
      if (kind === "file") return fileHandle(path)
      if (kind !== null) throw mismatch(name)
      if (!options?.create) throw notFound(name)
      await (await open(path, "a").catch(orNotFound(name))).close() // creates it empty, keeps a file made meanwhile
      return fileHandle(path)
    },
    async getDirectoryHandle(name, options) {
      const path = join(ref.path, entryName(name))
      const kind = await kindOf(path)
      if (kind === "directory") return nodeFolder(path)
      if (kind !== null) throw mismatch(name)
      if (!options?.create) throw notFound(name)
      await mkdir(path).catch(orNotFound(name)) // not recursive: a folder that is gone is not made again
      return nodeFolder(path)
    },
    async removeEntry(name, options) {
      const path = join(ref.path, entryName(name))
      const kind = await kindOf(path)
      if (kind === null) throw notFound(name)
      if (kind !== "directory" || options?.recursive) return rm(path, { recursive: true })
      if ((await readdir(path)).length > 0)
        throw new DOMException(`"${name}" is not empty`, "InvalidModificationError")
      await rmdir(path)
    },
    async *values() {
      for (const e of await readdir(ref.path, { withFileTypes: true }).catch(orNotFound(folder.name))) {
        if (e.isFile()) yield fileHandle(join(ref.path, e.name))
        else if (e.isDirectory()) yield nodeFolder(join(ref.path, e.name))
      }
    },
    async move(name) {
      const to = join(dirname(ref.path), entryName(name))
      if ((await kindOf(to)) !== null)
        throw new DOMException(`"${name}" already exists`, "InvalidModificationError")
      await rename(ref.path, to)
      ref.path = to
    },
    isSameEntry: other => sameEntry(ref, other)
  }
  places.set(folder, ref)
  return folder
}
