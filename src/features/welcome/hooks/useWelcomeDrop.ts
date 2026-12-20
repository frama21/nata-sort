import { useState, type DragEvent } from "react"

import { useMediaQuery } from "@/shared/lib/useMediaQuery"

/**
 * The drop target of the start screen: whether a folder is being dragged over it, whether this device can drag
 * a folder in at all, and the drop handler.
 * @param isLoading True while a project is loading (a drop is then ignored).
 * @param onDropFolder Receives the promise from `item.getAsFileSystemHandle()` of the dropped folder.
 * @returns `over`, `setOver`, `canDrop` and `onDrop`.
 */
export const useWelcomeDrop = (
  isLoading: boolean,
  onDropFolder: (handle: Promise<FileSystemHandle | null>) => void
) => {
  const [over, setOver] = useState(false)
  // A touch screen cannot drag a folder in: the frame is then a plain solid container and the hint is gone.
  const canDrop = !useMediaQuery("(pointer: coarse) and (hover: none)")

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    if (isLoading) return
    // The item is only valid inside this event, so the handle is requested right here.
    const item = [...e.dataTransfer.items].find(i => i.kind === "file")
    const handle = item?.getAsFileSystemHandle?.() ?? Promise.resolve(null)
    onDropFolder(handle)
  }

  return { over, setOver, canDrop, onDrop }
}
