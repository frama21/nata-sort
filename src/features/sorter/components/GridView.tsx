import { useEffect, useRef } from "react"
import { useVirtualizer } from "@tanstack/react-virtual"

import { Thumbnail } from "./Thumbnail"
import { type PhotoFile, type SortedMapping } from "@/core/project"
import { type Marks } from "@/core/catalog"
import { ScrollArea } from "@/shared/components/ui/scroll-area"
import { useMediaQuery } from "@/shared/lib/useMediaQuery"

interface GridViewProps {
  photos: PhotoFile[]
  currentIndex: number
  selectedKeys: Set<string>
  sortedPhotos: SortedMapping
  rawPreviewUrls: Map<string, string>
  catalogMarks?: ReadonlyMap<string, Marks>
  getFolderMeta: (folderId: string | undefined) => { name: string; color: string } | null
  onOpen: (index: number) => void
  onSelect: (index: number, mode: "toggle" | "range") => void
}

/**
 * Columns by viewport width (design-system MediaThumbnail, NATA grid): few, so every picture is big enough to judge
 * (about 130 px or more), and all cells the same size.
 */
const useColumns = (): number => {
  const xl = useMediaQuery("(min-width: 1280px)")
  const md = useMediaQuery("(min-width: 768px)")
  const sm = useMediaQuery("(min-width: 640px)")
  return xl ? 5 : md ? 4 : sm ? 3 : 2
}

/**
 * A responsive grid of every photo for bulk overview and multi-selection. Only the rows near the viewport are in
 * the DOM (virtualized), so a folder of thousands of photos stays light. Each row is measured, so the layout
 * follows the width.
 * @returns The grid.
 */
export const GridView = ({
  photos,
  currentIndex,
  selectedKeys,
  sortedPhotos,
  rawPreviewUrls,
  getFolderMeta,
  catalogMarks,
  onOpen,
  onSelect
}: GridViewProps) => {
  const viewportRef = useRef<HTMLDivElement>(null)
  const total = photos.length
  const cols = useColumns()
  const rows = Math.ceil(total / cols)
  // oxlint-disable-next-line react/incompatible-library -- the virtualizer is read inline each render, never memoized
  const virtualizer = useVirtualizer({
    count: rows,
    getScrollElement: () => viewportRef.current,
    // A 3:2 picture in a cell, 4 px, and the 16 px name; a measured row replaces this.
    estimateSize: () => {
      const width = (viewportRef.current?.clientWidth ?? 960) - 24
      return Math.round(((width - (cols - 1) * 8) / cols) * (2 / 3)) + 20
    },
    gap: 8,
    paddingStart: 12,
    paddingEnd: 61, // room at the end: as tall as the phone's folder panel, so the last row is never under the selection bar
    overscan: 3
  })

  // Coming back from the single view, centre the grid on the current photo instead of the top.
  // Scrolls the grid's own viewport only, so the page toolbar above never moves.
  useEffect(() => {
    if (currentIndex > 0 && currentIndex < total)
      virtualizer.scrollToIndex(Math.floor(currentIndex / cols), { align: "center", behavior: "auto" })
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (total === 0) return null

  return (
    <ScrollArea viewportRef={viewportRef} className="min-h-0 flex-1 animate-fade-in">
      <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map(row => (
          <div
            key={row.key}
            ref={virtualizer.measureElement}
            data-index={row.index}
            className="absolute top-0 left-0 grid w-full gap-2 px-3"
            style={{
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
              transform: `translateY(${row.start}px)`
            }}
          >
            {photos.slice(row.index * cols, row.index * cols + cols).map((photo, c) => {
              const i = row.index * cols + c
              return (
                <Thumbnail
                  key={photo.key}
                  photo={photo}
                  index={i}
                  size="md"
                  isCurrent={i === currentIndex}
                  isSelected={selectedKeys.has(photo.key)}
                  folderMeta={getFolderMeta(sortedPhotos[photo.key])}
                  marks={catalogMarks?.get(photo.key)}
                  rawPreviewUrl={rawPreviewUrls.get(photo.key)}
                  onOpen={onOpen}
                  onSelect={onSelect}
                />
              )
            })}
          </div>
        ))}
      </div>
    </ScrollArea>
  )
}
