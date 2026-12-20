import { FilterSummary } from "@/features/catalog"
import { Filmstrip } from "@/features/gallery"
import { isFiltering } from "@/core/session"
import { cn } from "@/shared/lib/utils"

import type { EditorPartProps } from "../types"
import { FilmstripToggle } from "./FilmstripToggle"
import { OneTapSort } from "./OneTapSort"

/**
 * What sits under the single view's photo, at the bottom of the canvas column and as wide as it (design-system
 * Filmstrip): the filter count (from 720 px), on a phone the strip's handle, the strip and the one-tap sort row.
 * @returns The strip and its rows.
 */
export const SingleStrip = ({ fs, layout, model }: EditorPartProps) => {
  const { isMid, zoomed, filmstripOpen, setFilmstripOpen, setSheet } = layout
  const { visible, totalPhotos, resetFilter, onSelect, assignToFolder } = model
  return (
    <>
      {/* From 720 px the left panel has the marks, so only, while a filter set in the grid narrows the view, its
          count and Reset (the filter itself is the grid's). */}
      {isMid && isFiltering(fs.filter) && (
        <div className="mt-auto flex min-h-10 shrink-0 items-center">
          <FilterSummary filtering shown={visible.length} total={totalPhotos} onReset={resetFilter} />
        </div>
      )}
      {!isMid && (
        <FilmstripToggle open={filmstripOpen} zoomed={zoomed} onToggle={() => setFilmstripOpen(!filmstripOpen)} />
      )}
      {(isMid || filmstripOpen) && (
        <Filmstrip
          // On a phone the handle, the strip and the folder row form one block: no column gap between them.
          className={cn("shrink-0", isMid ? "mt-0" : "-mt-3", !isMid && zoomed && "hidden")}
          photos={model.inView}
          currentIndex={model.viewPos}
          sortedPhotos={fs.sortedPhotos}
          rawPreviewUrls={fs.rawThumbUrls}
          getFolderMeta={fs.getFolderMeta}
          catalogMarks={fs.catalogMarks}
          onOpen={index => fs.goToIndex(visible[index])}
          selectedKeys={fs.selectedKeys}
          onSelect={(index, mode) => onSelect(visible[index], mode)}
        />
      )}
      {!isMid && (
        <div className="-mx-3 -mt-3 shrink-0 border-t border-border bg-surface px-3">
          <OneTapSort
            folders={fs.folders}
            moveMode={fs.moveMode}
            onSortTo={folderId => assignToFolder(fs.currentIndex, folderId)}
            onOpenFolders={() => setSheet("folders")}
          />
        </div>
      )}
    </>
  )
}
