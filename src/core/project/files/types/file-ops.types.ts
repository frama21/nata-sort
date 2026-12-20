import type { FileHandlePort, FolderPort } from "../../../ports/index.ts"

/** A file handle that can move itself into another folder (Chromium; not in every browser's typings). */
export type MovableHandle = FileHandlePort & { move(destDir: FolderPort, destName: string): Promise<void> }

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
