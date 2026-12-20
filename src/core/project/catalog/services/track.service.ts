// Looking for files of a project folder: by path, and the files of a directory.
import type { FolderPort } from "../../../ports/index.ts"

/**
 * The file at a path relative to the project folder.
 * @param root The project folder.
 * @param path The path, `/`-separated.
 * @returns The file, or null when it is not there (or cannot be read).
 */
export const resolveFile = async (root: FolderPort, path: string): Promise<File | null> => {
  try {
    const parts = path.split("/")
    let dir = root
    for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part)
    return await (await dir.getFileHandle(parts[parts.length - 1])).getFile()
  } catch {
    return null
  }
}

/**
 * Adds the files directly in a directory to a list.
 * @param dir The directory.
 * @param prefix Put before each file name to make its path.
 * @param out The list to add to.
 */
export const listFiles = async (dir: FolderPort, prefix: string, out: { path: string; file: File }[]) => {
  for await (const entry of dir.values()) {
    if (entry.kind !== "file") continue
    try {
      out.push({ path: prefix + entry.name, file: await entry.getFile() })
    } catch {
      // A file that vanished or is locked cannot be a candidate.
    }
  }
}
