import { useEffect, useRef } from "react"
import { useTranslation } from "react-i18next"
import { useVirtualizer } from "@tanstack/react-virtual"

import { Thumbnail } from "./Thumbnail"
import { type PhotoFile, type SortedMapping } from "@/core/project"
import { type Marks } from "@/core/catalog"
import { ScrollArea } from "@/shared/components/ui/scroll-area"
import { cn } from "@/shared/lib/utils"
import { useMediaQuery } from "@/shared/lib/useMediaQuery"

interface FilmstripProps {
  photos: PhotoFile[]
  currentIndex: number
  selectedKeys: Set<string>
  sortedPhotos: SortedMapping
  rawPreviewUrls: Map<string, string>
  catalogMarks?: ReadonlyMap<string, Marks>
  getFolderMeta: (folderId: string | undefined) => { name: string; color: string } | null
  onOpen: (index: number) => void
  onSelect: (index: number, mode: "toggle" | "range") => void
  className?: string
}

/**
 * The strip of thumbnails under the canvas (design-system/components/Filmstrip): it is for moving between
 * photos. A click or tap goes to that photo, and the check button of an item (NATA exception) selects it; the one being viewed has a 2 px accent
 * outline. It is 112 px high (72 px on phones: NATA exception, larger items than the suite's 88 and 64) and as wide as the canvas column (it cancels the column's 12 px
 * padding), sits at the bottom of it with a line above only, scrolls sideways, and keeps the current photo centred.
 * The arrow keys move between photos through the viewer's own key handling.
 * @returns The strip.
 */
export const Filmstrip = ({
  photos,
  currentIndex,
  selectedKeys,
  sortedPhotos,
  rawPreviewUrls,
  getFolderMeta,
  catalogMarks,
  onOpen,
  onSelect,
  className
}: FilmstripProps) => {
  const { t } = useTranslation()
  const viewportRef = useRef<HTMLDivElement>(null)
  // 144 px items (96 px on phones) and an 8 px gap: only the ones near the viewport are in the DOM.
  const item = useMediaQuery("(min-width: 640px)") ? 144 : 96
  // oxlint-disable-next-line react/incompatible-library -- the virtualizer is read inline each render, never memoized
  const virtualizer = useVirtualizer({
    horizontal: true,
    count: photos.length,
    getScrollElement: () => viewportRef.current,
    estimateSize: () => item,
    getItemKey: i => photos[i].key,
    gap: 8,
    paddingStart: 8,
    paddingEnd: 8,
    overscan: 8
  })

  // Centre the current photo by scrolling the strip itself; scrollIntoView would also scroll
  // the page, shifting the viewer on every step when the strip is below the fold.
  // Stepping is a keyboard action (100+ a day): the strip jumps, it never glides.
  useEffect(() => {
    if (currentIndex < photos.length)
      virtualizer.scrollToIndex(currentIndex, { align: "center", behavior: "auto" })
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the virtualizer object changes every render
  }, [currentIndex, item])

  if (photos.length === 0) return null

  return (
    <ScrollArea
      orientation="horizontal"
      viewportRef={viewportRef}
      viewportClassName="max-[719px]:[scrollbar-width:none]"
      className={cn(
        "-mx-3 mt-auto h-28 w-[calc(100%+1.5rem)] touch-pan-x animate-fade-in border-t border-border bg-surface max-sm:h-18 min-[720px]:-mb-3",
        className
      )}
    >
      <ul
        role="listbox"
        aria-orientation="horizontal"
        aria-label={t("filmstrip.aria")}
        className="relative h-full list-none"
        style={{ width: virtualizer.getTotalSize() }}
      >
        {virtualizer.getVirtualItems().map(row => {
          const photo = photos[row.index]
          return (
            <li
              key={row.key}
              role="presentation"
              className="absolute top-2 left-0 max-sm:top-1"
              style={{ transform: `translateX(${row.start}px)` }}
            >
              <Thumbnail
                photo={photo}
                index={row.index}
                size="sm"
                isCurrent={row.index === currentIndex}
                isSelected={selectedKeys.has(photo.key)}
                folderMeta={getFolderMeta(sortedPhotos[photo.key])}
                marks={catalogMarks?.get(photo.key)}
                rawPreviewUrl={rawPreviewUrls.get(photo.key)}
                onOpen={onOpen}
                onSelect={onSelect}
              />
            </li>
          )
        })}
      </ul>
    </ScrollArea>
  )
}
