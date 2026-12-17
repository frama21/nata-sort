import type { FileFormatConfig } from "../media/config/file-formats"
import type { PhotoMetadata } from "../media/types/media.types"
import type { FileHandlePort, FolderPort } from "../ports/folder.types"

export interface PhotoFile {
  id: number
  /** Stable identifier within a directory (the file name). Used for persisted mappings. */
  key: string
  name: string
  handle: FileHandlePort
  file: File
  size: number
  format: FileFormatConfig
  /** May be a lightweight placeholder until metadata is lazily extracted. */
  metadata: PhotoMetadata
}

export interface SortFolder {
  id: string
  name: string
  shortcut: string | null
  color: string
  createdAt: number
  dirHandle: FolderPort | null
}

/** Maps a stable photo key (file name) to the id of the folder it was sorted into. */
export interface SortedMapping {
  [photoKey: string]: string
}

export type MoveMode = "cut" | "copy"

export type NavigationDirection = "next" | "prev"

/** Main content layout: the single-photo viewer or the thumbnail grid. */

/**
 * A fully serializable record of a sort action. Intentionally holds NO
 * FileSystem handles or File objects so it survives JSON.stringify intact.
 */
export interface SortOperation {
  photoName: string
  folderId: string
  folderName: string
  mode: MoveMode
  success: boolean
  error?: string
  timestamp: number
}

export interface ProjectState {
  version: string
  folders: Array<{
    id: string
    name: string
    shortcut: string | null
    color: string
    createdAt: number
  }>
  sortedPhotos: SortedMapping
  moveMode: MoveMode
  currentIndex: number
  timestamp: number
}
