import { useEffect, useRef } from "react"
import { useTranslation } from "react-i18next"

import { Thumbnail } from "./Thumbnail"
import type { Marks } from "../utils/catalog-marks.utils"
import { ScrollArea } from "@/shared/components/ui/scroll-area"
import { cn } from "@/shared/lib/utils"
import type { PhotoFile, SortedMapping } from "../types/sorter.types"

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
 * outline. It is 88 px high (64 px on phones) and as wide as the canvas column (it cancels the column's 12 px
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
  const currentRef = useRef<HTMLLIElement | null>(null)

  // Centre the current photo by scrolling the strip itself; scrollIntoView would also scroll
  // the page, shifting the viewer on every step when the strip is below the fold.
  useEffect(() => {
    const root = viewportRef.current
    const el = currentRef.current
    if (!root || !el) return
    const left =
      root.scrollLeft +
      el.getBoundingClientRect().left -
      root.getBoundingClientRect().left -
      (root.clientWidth - el.offsetWidth) / 2
    // Stepping is a keyboard action (100+ a day): the strip jumps, it never glides.
    root.scrollTo({ left, behavior: "auto" })
  }, [currentIndex])

  if (photos.length === 0) return null

  return (
    <ScrollArea
      orientation="horizontal"
      viewportRef={viewportRef}
      viewportClassName="max-[719px]:[scrollbar-width:none]"
      className={cn(
        "-mx-3 mt-auto h-22 w-[calc(100%+1.5rem)] touch-pan-x animate-fade-in border-t border-border bg-surface max-sm:h-16 min-[720px]:-mb-3",
        className
      )}
    >
      <ul
        role="listbox"
        aria-orientation="horizontal"
        aria-label={t("filmstrip.aria")}
        className="flex list-none gap-2 p-2"
      >
        {photos.map((photo, i) => (
          <li key={photo.key} role="presentation" ref={i === currentIndex ? currentRef : undefined}>
            <Thumbnail
              photo={photo}
              index={i}
              size="sm"
              isCurrent={i === currentIndex}
              isSelected={selectedKeys.has(photo.key)}
              folderMeta={getFolderMeta(sortedPhotos[photo.key])}
              marks={catalogMarks?.get(photo.key)}
              rawPreviewUrl={rawPreviewUrls.get(photo.key)}
              onOpen={onOpen}
              onSelect={onSelect}
            />
          </li>
        ))}
      </ul>
    </ScrollArea>
  )
}
