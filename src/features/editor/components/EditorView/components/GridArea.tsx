import { FilterSummary } from "@/features/catalog"
import { GridView } from "@/features/gallery"
import { isFiltering } from "@/core/session"
import { NO_MARKS } from "@/core/catalog"

import type { EditorPartProps } from "../types"
import { BatchActionBar } from "./BatchActionBar"
import { NoMatchState } from "./NoMatchState"
import { SelectionDock } from "./SelectionDock"

/**
 * The grid view: its filter summary, the grid with the selection bar over its bottom edge, and on a phone the
 * dock of a selection.
 * @returns The grid area.
 */
export const GridArea = ({ fs, layout, model }: EditorPartProps) => {
  const { isMid, setViewMode, setSheet } = layout
  const { visible, totalPhotos, selectedCount, resetFilter, assignToFolder } = model
  return (
    // The grid and its selection bar share one box: the bar overlays the bottom of the grid and stays put
    // while the grid scrolls (design-system SelectionBar), with no band of its own under the grid.
    <>
      {/* The filter is the top bar's Filter button; here only, while it narrows the view, its count and Reset. */}
      {isFiltering(fs.filter) && (
        <div className="flex min-h-10 shrink-0 items-center">
          <FilterSummary filtering shown={visible.length} total={totalPhotos} onReset={resetFilter} />
        </div>
      )}
      <div className="relative flex min-h-0 flex-1 flex-col">
        {model.noMatch ? (
          <NoMatchState onReset={resetFilter} />
        ) : (
          <GridView
            photos={model.inView}
            currentIndex={model.viewPos}
            selectedKeys={fs.selectedKeys}
            sortedPhotos={fs.sortedPhotos}
            rawPreviewUrls={fs.rawThumbUrls}
            getFolderMeta={fs.getFolderMeta}
            catalogMarks={fs.catalogMarks}
            onOpen={index => {
              fs.goToIndex(visible[index])
              setViewMode("single")
            }}
            onSelect={(index, mode) => model.onSelect(visible[index], mode)}
          />
        )}
        {isMid && (
          <BatchActionBar
            count={selectedCount}
            folders={fs.folders}
            moveMode={fs.moveMode}
            onAssignFolder={fs.batchAssignToFolder}
            onClear={fs.clearSelection}
          />
        )}
      </div>
      {/* A phone's selection: its marks and folder buttons, acting on every selected photo (the grid has no
          folder row of its own until something is selected). */}
      {!isMid && selectedCount > 0 && (
        <SelectionDock
          marks={(model.selectionLead && fs.catalogMarks.get(model.selectionLead.key)) || NO_MARKS}
          writable={fs.catalogWritable}
          onMark={fs.applyCatalogAction}
          folders={fs.folders}
          moveMode={fs.moveMode}
          onSortTo={folderId => assignToFolder(fs.currentIndex, folderId)}
          onOpenFolders={() => setSheet("folders")}
        />
      )}
    </>
  )
}
