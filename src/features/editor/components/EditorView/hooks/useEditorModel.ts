import { needsDecoder } from "@/core/media"
import { NO_FILTER } from "@/core/session"
import type { FileSystemHook } from "@/shared/types/file-system.types"

import { countByFolder, countUnsorted } from "../helpers"
import type { EditorModel } from "../types"

/**
 * What the editor derives from the session for one render: the counts, the current photo with its metadata, the
 * photos in view and the sorting and selecting actions of the views.
 * @param fs - The session controller.
 * @returns The derived values.
 */
export const useEditorModel = (fs: FileSystemHook): EditorModel => {
  const baseCurrentPhoto = fs.getCurrentPhoto()
  const totalPhotos = fs.photos.length
  const selectedCount = fs.selectedKeys.size

  // Count photos that still need sorting.
  const unsortedCount = countUnsorted(fs.photos, fs.sortedPhotos)
  const sortedCount = totalPhotos - unsortedCount
  const allSorted = totalPhotos > 0 && unsortedCount === 0

  // Merge the lazily-extracted metadata into the current photo for display.
  const currentPhoto = baseCurrentPhoto
    ? {
        ...baseCurrentPhoto,
        metadata: fs.metadataByKey.get(baseCurrentPhoto.key) ?? baseCurrentPhoto.metadata
      }
    : null

  const currentRawPreview =
    currentPhoto && needsDecoder(currentPhoto.format) ? fs.rawPreviewUrls.get(currentPhoto.key) || null : null

  // The filter only narrows the view: the viewer, the grid and the strip show (and count) the photos in view.
  const { visible } = fs
  const inView = visible.map(i => fs.photos[i])
  const viewPos = visible.indexOf(fs.currentIndex) // -1 when the current photo is out of view
  const noMatch = totalPhotos > 0 && visible.length === 0
  const resetFilter = () => fs.setFilter(NO_FILTER)
  // The photo that decides a toggle of the selection's marks: the one in view if it is selected, else the first selected.
  const selectedPhotos = fs.photos.filter(p => fs.selectedKeys.has(p.key))
  const selectionLead = selectedPhotos.find(p => p.key === baseCurrentPhoto?.key) ?? selectedPhotos[0]

  // With a multi-selection active, sorting (folder button or shortcut) applies to
  // the WHOLE selection; otherwise it sorts just the given (current) photo.
  const onSelect = (index: number, mode: "toggle" | "range") =>
    mode === "range" ? fs.selectRangeTo(index) : fs.toggleSelect(index)

  const assignToFolder = (index: number, folderId: string) =>
    fs.selectedKeys.size > 0 ? fs.batchAssignToFolder(folderId) : fs.assignPhotoToFolder(index, folderId)

  return {
    currentPhoto,
    currentRawPreview,
    totalPhotos,
    selectedCount,
    unsortedCount,
    sortedCount,
    allSorted,
    inView,
    visible,
    viewPos,
    noMatch,
    resetFilter,
    selectionLead,
    assignToFolder,
    onSelect,
    folderCounts: countByFolder(fs.sortedPhotos)
  }
}
