// Browser-only File System Access typings that lib.dom lacks (Chromium). The engine does not use them: it sees
// folders through the FolderPort.
interface Window {
  showDirectoryPicker(options?: { id?: string; mode?: "read" | "readwrite" }): Promise<FileSystemDirectoryHandle>
}
// A dropped file or folder as a File System Access handle (Chromium); not part of lib.dom.
interface DataTransferItem {
  getAsFileSystemHandle?: () => Promise<FileSystemHandle | null>
}
// File System Access permission API (Chromium); not part of lib.dom.
interface FileSystemHandle {
  queryPermission(descriptor?: { mode?: "read" | "readwrite" }): Promise<PermissionState>
  requestPermission(descriptor?: { mode?: "read" | "readwrite" }): Promise<PermissionState>
}
