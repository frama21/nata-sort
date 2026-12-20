import type { PhotoFile, SortedMapping } from "@/core/project"

/**
 * How many photos still need sorting. Mappings can outnumber photos when files were deleted on disk, so this
 * derives from the live photo list.
 * @param photos - The photos of the open folder.
 * @param sortedPhotos - Where each sorted photo went, by photo key.
 * @returns The photos without a folder.
 */
export const countUnsorted = (photos: readonly PhotoFile[], sortedPhotos: SortedMapping): number =>
  photos.filter(p => !sortedPhotos[p.key]).length

/**
 * How many photos each folder holds, for the folder rows.
 * @param sortedPhotos - Where each sorted photo went, by photo key.
 * @returns The count by folder id.
 */
export const countByFolder = (sortedPhotos: SortedMapping): Record<string, number> => {
  const counts: Record<string, number> = {}
  for (const folderId of Object.values(sortedPhotos)) counts[folderId] = (counts[folderId] ?? 0) + 1
  return counts
}
