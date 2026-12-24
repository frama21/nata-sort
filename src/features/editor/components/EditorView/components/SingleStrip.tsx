import { Filmstrip } from "@/features/gallery"
import { cn } from "@/shared/lib/utils"

import type { EditorPartProps } from "../types"
import { FilmstripToggle } from "./FilmstripToggle"
import { OneTapSort } from "./OneTapSort"

/**
 * What sits under the single view's photo, at the bottom of the canvas column and as wide as it (design-system
 * Filmstrip): on a phone the strip's handle, the strip and the one-tap sort row.
 * @returns The strip and its rows.
 */
export const SingleStrip = ({ fs, layout, model }: EditorPartProps) => {
  const { isMid, zoomed, filmstripOpen, setFilmstripOpen, setSheet } = layout
  const { visible, onSelect, assignToFolder } = model
  return (
    <>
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
          onInView={fs.setPhotosInView}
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
