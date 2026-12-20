// What the engine needs from a folder on disk. The browser's File System Access handles fit this shape, so the
// browser adapter hands a native handle over as it is (one cast where the user picks a folder, see app/platform);
// a Node adapter over `node:fs` and the in-memory fake of the tests implement the same interface.

/** A writable stream for one file. */
export interface FileWriter {
  write(data: Blob | ArrayBuffer | ArrayBufferView<ArrayBuffer> | string): Promise<void>
  close(): Promise<void>
}

/** Permission modes of a folder or file the user granted access to. */
export type PermissionMode = "read" | "readwrite"

/** The answer to a permission query or request. */
export type PermissionResult = "granted" | "denied" | "prompt"

/** A file in a folder. */
export interface FileHandlePort {
  readonly kind: "file"
  readonly name: string
  getFile(): Promise<File>
  createWritable(options?: { keepExistingData?: boolean }): Promise<FileWriter>
  isSameEntry?(other: unknown): Promise<boolean>
  queryPermission?(descriptor?: { mode?: PermissionMode }): Promise<PermissionResult>
  requestPermission?(descriptor?: { mode?: PermissionMode }): Promise<PermissionResult>
}

/** A folder: the project folder, a sort folder, or a subfolder. */
export interface FolderPort {
  readonly kind: "directory"
  readonly name: string
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileHandlePort>
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<FolderPort>
  removeEntry(name: string, options?: { recursive?: boolean }): Promise<void>
  values(): AsyncIterable<FileHandlePort | FolderPort>
  /** Renames the folder in place where the platform can (Chromium); the engine copies file by file otherwise. */
  move?(name: string): Promise<void>
  isSameEntry?(other: unknown): Promise<boolean>
  queryPermission?(descriptor?: { mode?: PermissionMode }): Promise<PermissionResult>
  requestPermission?(descriptor?: { mode?: PermissionMode }): Promise<PermissionResult>
}
