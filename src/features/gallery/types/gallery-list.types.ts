import type { Marks } from "@/core/catalog"
import type { PhotoFile, SortedMapping } from "@/core/project"

/** The sort status of a photo: its folder's name and colour. */
export interface FolderMeta {
  name: string
  color: string
}

/** What the grid and the filmstrip both need to list the photos of a project. */
export interface GalleryListProps {
  photos: PhotoFile[]
  currentIndex: number
  selectedKeys: Set<string>
  sortedPhotos: SortedMapping
  rawPreviewUrls: Map<string, string>
  catalogMarks?: ReadonlyMap<string, Marks>
  getFolderMeta: (folderId: string | undefined) => FolderMeta | null
  /** Told the keys of the photos on screen, after every render (scrolling included). */
  onInView: (keys: string[]) => void
  onOpen: (index: number) => void
  onSelect: (index: number, mode: "toggle" | "range") => void
}
