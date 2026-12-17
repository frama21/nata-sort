// File operations on folder handles. Pure: no component state.
import { isSupportedImage } from "../../media/config/file-formats"
import type { FileHandlePort, FolderPort } from "../../ports/folder.types"
import type { MoveMode, PhotoFile } from "../project.types"

/** A file handle that can move itself into another folder (Chromium; not in every browser's typings). */
type MovableHandle = FileHandlePort & { move(destDir: FolderPort, destName: string): Promise<void> }

const fileExists = async (dir: FolderPort, name: string): Promise<boolean> => {
  try {
    await dir.getFileHandle(name)
    return true
  } catch {
    return false
  }
}

/**
 * Avoids silently overwriting: appends _1, _2, ... when a name already exists.
 * @param dir The folder the file will go into.
 * @param name The wanted file name.
 * @returns `name`, or the first free `name_N.ext`.
 */
export const getUniqueFileName = async (dir: FolderPort, name: string): Promise<string> => {
  if (!(await fileExists(dir, name))) return name
  const dot = name.lastIndexOf(".")
  const base = dot > 0 ? name.slice(0, dot) : name
  const ext = dot > 0 ? name.slice(dot) : ""
  let i = 1
  let candidate = `${base}_${i}${ext}`
  while (await fileExists(dir, candidate)) {
    i += 1
    candidate = `${base}_${i}${ext}`
  }
  return candidate
}

/**
 * Writes a file into a folder, creating it.
 * @param dir The folder.
 * @param name The file name to create.
 * @param file The content.
 * @returns The handle of the new file.
 */
export const writeFileTo = async (dir: FolderPort, name: string, file: File): Promise<FileHandlePort> => {
  const handle = await dir.getFileHandle(name, { create: true })
  const writable = await handle.createWritable()
  await writable.write(file)
  await writable.close()
  return handle
}

/**
 * Moves a file handle: the native move() when it works, else copy-then-delete. Some browsers (Chrome on
 * Android) have move() but throw InvalidStateError for it, so a failure falls back too.
 * @param handle The file to move.
 * @param destDir The folder to move it into.
 * @param destName The name it gets there.
 * @param sourceDir The folder it is in now.
 * @param sourceName Its name there.
 */
export const moveFileHandle = async (
  handle: FileHandlePort,
  destDir: FolderPort,
  destName: string,
  sourceDir: FolderPort,
  sourceName: string
): Promise<void> => {
  if ("move" in handle) {
    try {
      await (handle as MovableHandle).move(destDir, destName)
      return
    } catch (err) {
      console.warn("[FileOps] move() failed, copying instead:", err)
    }
  }
  const file = await handle.getFile()
  await writeFileTo(destDir, destName, file)
  await sourceDir.removeEntry(sourceName)
}

/**
 * Copies or moves a photo into a target directory, never overwriting.
 * @param photo The photo.
 * @param targetDir The sort folder's directory.
 * @param mode `cut` moves, `copy` copies.
 * @param rootDir The project folder (where the photo is).
 * @returns The created name plus the file's handle at its final location (unchanged for copy).
 */
export const applyAssign = async (
  photo: PhotoFile,
  targetDir: FolderPort,
  mode: MoveMode,
  rootDir: FolderPort
): Promise<{ createdName: string; handle: FileHandlePort }> => {
  const createdName = await getUniqueFileName(targetDir, photo.name)
  if (mode === "cut") {
    await moveFileHandle(photo.handle, targetDir, createdName, rootDir, photo.name)
    return { createdName, handle: await targetDir.getFileHandle(createdName) }
  }
  await writeFileTo(targetDir, createdName, photo.file)
  return { createdName, handle: photo.handle }
}

export interface ClearedFolder {
  /** Files taken out of the folder to the root (`from` in the folder, `to` at the root). */
  moved: { from: string; to: string; handle: FileHandlePort }[]
  /** Copies deleted. */
  deleted: string[]
  /** Entries left in the directory: other apps' content (subfolders, other files) or a file that could not be handled. */
  kept: number
  /** The directory was empty after that and is removed. */
  removed: boolean
}

/**
 * Removes only NATA's own files from a sort folder, then the directory if nothing else is in it. NATA's files are
 * the media files directly in it: a copy is deleted, a cut file goes back to the root (never overwriting). Subfolders
 * and other files are never touched.
 * @param root The project folder.
 * @param dir The folder's directory (a child of `root`).
 * @param mode The current mode; a file in `cutNames` goes back to the root in either mode.
 * @param cutNames Names of files known to have been cut into the folder.
 * @returns What was done.
 */
export const clearSortFolder = async (
  root: FolderPort,
  dir: FolderPort,
  mode: MoveMode,
  cutNames: ReadonlySet<string> = new Set()
): Promise<ClearedFolder> => {
  const out: ClearedFolder = { moved: [], deleted: [], kept: 0, removed: false }
  const entries: (FileHandlePort | FolderPort)[] = []
  for await (const entry of dir.values()) entries.push(entry)
  for (const entry of entries) {
    if (entry.kind !== "file" || !isSupportedImage(entry.name)) {
      out.kept++
      continue
    }
    try {
      if (mode === "cut" || cutNames.has(entry.name)) {
        const back = await getUniqueFileName(root, entry.name)
        await moveFileHandle(entry, root, back, dir, entry.name)
        out.moved.push({ from: entry.name, to: back, handle: await root.getFileHandle(back) })
      } else {
        await dir.removeEntry(entry.name)
        out.deleted.push(entry.name)
      }
    } catch (err) {
      console.warn("[FileOps] could not clear a file from a folder:", err)
      out.kept++
    }
  }
  if (out.kept === 0) {
    try {
      await root.removeEntry(dir.name)
      out.removed = true
    } catch (err) {
      // Already gone (a DOMException is an Error): nothing left to remove.
      if (err instanceof Error && err.name === "NotFoundError") out.removed = true
      else out.kept++
    }
  }
  return out
}
