// The browser's folder pickers (the adapter, "Aksi app"): the engine takes the folder as a `FolderPort`, only the
// browser can ask the user for one.
import { t } from "i18next"

import type { FolderPort } from "@/core/ports"
import { PROJECT_PICKER_OPTIONS } from "@/features/sorter/utils/project-picker"

/**
 * The folder the user picks (call it inside the click that asked for it).
 * @returns The picked folder.
 */
export const pickDirectory = async (): Promise<FolderPort> => {
  if (!("showDirectoryPicker" in window)) throw new Error(t("toast.browserUnsupported"))
  return window.showDirectoryPicker(PROJECT_PICKER_OPTIONS)
}

/**
 * The folder dragged onto the start screen, once the browser lets us write to it.
 * @param dropped The promise from `item.getAsFileSystemHandle()`, called inside the drop event.
 * @returns The dropped folder, with write permission.
 */
export const droppedFolder = async (dropped: Promise<FileSystemHandle | null>): Promise<FolderPort> => {
  const handle = await dropped
  if (!handle || handle.kind !== "directory") throw new Error(t("toast.dropNotFolder"))
  // A drop counts as a user gesture, so the browser may ask for write access here.
  const dir = handle as unknown as FolderPort
  const options = { mode: "readwrite" } as const
  if (
    (await dir.queryPermission?.(options)) !== "granted" &&
    (await dir.requestPermission?.(options)) !== "granted"
  ) {
    throw new Error(t("toast.recentPermissionDenied"))
  }
  return dir
}
