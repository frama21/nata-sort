// What the folder collections do to the directories: listing the media in one, finding a file by path, and renaming a
// directory (the native move, or a copy of the tree).
import { isSupportedImage } from "../../../media/index.ts"
import type { FileHandlePort, FolderPort } from "../../../ports/index.ts"
import { moveFileHandle } from "../../files/index.ts"
import type { MediaFile } from "../types/index.ts"

/**
 * The media files directly in a directory.
 * @param dir The directory.
 * @returns Each file with its name; a file that cannot be read now is left out (the next sync picks it up).
 */
export const listMedia = async (dir: FolderPort): Promise<MediaFile[]> => {
  const out: MediaFile[] = []
  for await (const entry of dir.values()) {
    if (entry.kind !== "file" || !isSupportedImage(entry.name)) continue
    try {
      out.push({ name: entry.name, file: await entry.getFile() })
    } catch {
      // A file that cannot be read now is left out; the next sync picks it up.
    }
  }
  return out
}

/**
 * The file at a path relative to the project folder.
 * @param root The project folder.
 * @param path The path, `/`-separated.
 * @returns Its directory, its name and its handle; throws when it is not there.
 */
export const fileAt = async (root: FolderPort, path: string) => {
  const parts = path.split("/")
  let dir = root
  for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part)
  const name = parts[parts.length - 1]
  return { dir, name, handle: await dir.getFileHandle(name) }
}

/**
 * Whether the project folder has a directory of that name.
 * @param root The project folder.
 * @param name The directory name.
 * @returns True when it exists.
 */
export const exists = async (root: FolderPort, name: string) => {
  try {
    await root.getDirectoryHandle(name)
    return true
  } catch {
    return false
  }
}

// Moves everything in `src` (subdirectories too) into `dest`, removing each emptied subdirectory from `src`.
const moveTree = async (src: FolderPort, dest: FolderPort): Promise<void> => {
  const entries: (FileHandlePort | FolderPort)[] = []
  for await (const entry of src.values()) entries.push(entry)
  for (const entry of entries) {
    if (entry.kind === "file") {
      await moveFileHandle(entry, dest, entry.name, src, entry.name)
    } else {
      const sub = await dest.getDirectoryHandle(entry.name, { create: true })
      await moveTree(entry, sub)
      await src.removeEntry(entry.name)
    }
  }
}

/**
 * Renames a sort folder's directory: the native move when the browser has it, else a new directory, everything
 * in it (subfolders too) moved into it, and the old one removed once empty.
 * @param root The project folder.
 * @param dir The folder's directory.
 * @param to The new name.
 * @returns The directory under its new name.
 */
export const renameDir = async (root: FolderPort, dir: FolderPort, to: string): Promise<FolderPort> => {
  if (dir.move) {
    try {
      await dir.move(to)
      return await root.getDirectoryHandle(to)
    } catch {
      // Not supported for this directory: move the files one by one.
    }
  }
  const dest = await root.getDirectoryHandle(to, { create: true })
  await moveTree(dir, dest)
  await root.removeEntry(dir.name)
  return dest
}
