import { useTranslation } from "react-i18next"

import {
  CatalogAmbiguityDialog,
  CatalogDamageBanner,
  CollectionSyncDialog,
  FilterPopover
} from "@/features/catalog"
import { ShortcutHelp } from "@/features/shortcuts-help"
import { Banner } from "@/shared/components/ui/banner"
import { cn } from "@/shared/lib/utils"
import { useProjectStore } from "@/shared/stores/project.store"

import {
  ExternalChangeBanner,
  FoldersPanel,
  GridArea,
  InfoPanel,
  MobileActionBar,
  PhoneSheets,
  ProgressBar,
  SingleStrip,
  SingleViewer,
  StatusBar
} from "./components"
import { useEditorKeys, useEditorLayout, useEditorModel, usePhotoWindow } from "./hooks"
import type { EditorViewProps } from "./types"

/**
 * The main sorting workspace, shown once a folder is open. Desktop: a folders panel
 * (left), the photo viewer / grid on a canvas (centre), a details panel (right) and a
 * status bar. Phones/tablets: one column, with both panels in sheets and the
 * mobile/batch action bars. Owns the local view-mode toggle and the
 * grid-only selection shortcuts; all session state comes from the `fs`
 * controller passed in by the app shell.
 * @returns The workspace.
 */
export const EditorView = ({ fs, closing = false }: EditorViewProps) => {
  const { t } = useTranslation()
  const layout = useEditorLayout(fs.filter)
  const model = useEditorModel(fs)
  const photoWindow = usePhotoWindow(fs, model, layout.viewMode)
  useEditorKeys(fs, layout.viewMode)

  const { viewMode, setViewMode, isMid, isWide, floatingInfo, detailsOpen, setDetailsOpen, sheet, setSheet } =
    layout
  const { totalPhotos, selectedCount, visible, viewPos } = model

  const foldersPanel = <FoldersPanel fs={fs} model={model} isMid={isMid} />
  const infoPanel = <InfoPanel fs={fs} model={model} />

  return (
    <div
      inert={closing}
      className={cn(
        // The editor is exactly the screen on a phone too: the page itself never scrolls, the viewer shrinks.
        "flex h-full min-h-0 flex-col",
        closing && "animate-fade-out"
      )}
    >
      <CatalogDamageBanner
        damage={fs.catalogDamage}
        onRecover={fs.recoverCatalog}
        onDismiss={fs.dismissCatalogDamage}
      />
      <ExternalChangeBanner show={fs.externalChange} onReload={fs.reloadExternal} onKeep={fs.keepMine} />
      <div className={cn("relative flex min-h-0 flex-1 flex-col min-[720px]:flex-row")}>
        {isMid && (
          <nav
            aria-label={t("folder.title")}
            // Flat panel (design-system PanelSection): its sections keep their height and the panel scrolls.
            className={cn(
              "flex w-60 shrink-0 flex-col overscroll-contain overflow-y-auto border-r border-border bg-surface animate-slide-in-left"
            )}
          >
            {foldersPanel}
          </nav>
        )}

        {/* Canvas: selection controls, progress, viewer / grid, filmstrip */}
        <div
          className={cn(
            "flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-hidden bg-canvas p-3 min-[720px]:overflow-y-auto min-[720px]:overscroll-contain min-[720px]:pb-3 animate-rise",
            // Room under the content for the bottom bar; the grid goes down to it, and the folder buttons of a
            // selection float over it. The single view's folder row is the last thing in the column.
            "pb-[calc(3.5rem+env(safe-area-inset-bottom))]"
          )}
        >
          <ProgressBar current={fs.currentIndex} total={totalPhotos} sorted={model.sortedCount} />
          {model.allSorted && <Banner tone="success" title={t("editor.allSorted", { count: totalPhotos })} />}

          {viewMode === "single" ? (
            <SingleViewer fs={fs} layout={layout} model={model} photoWindow={photoWindow} />
          ) : (
            <GridArea fs={fs} layout={layout} model={model} />
          )}
          <ShortcutHelp />
          {viewMode === "single" && <SingleStrip fs={fs} layout={layout} model={model} />}
        </div>

        {(isWide || floatingInfo) && (
          <aside
            aria-label={t("editor.infoPanel")}
            className={cn(
              "flex w-70 shrink-0 flex-col overscroll-contain overflow-y-auto border-l border-border bg-surface",
              // Between 720 and 1079 px it floats over the canvas from the right: no scrim, Escape or the help menu closes it.
              floatingInfo
                ? "absolute inset-y-0 right-0 z-(--z-panel) shadow-e1 animate-slide-in-right"
                : "animate-slide-in-right"
            )}
          >
            {infoPanel}
          </aside>
        )}
      </div>

      {/* Always mounted so screen readers announce selection changes (the visible counts come and go). */}
      <p role="status" className="sr-only">
        {selectedCount > 0 ? t("editor.selectedCount", { count: selectedCount }) : ""}
      </p>

      <StatusBar total={totalPhotos} unsorted={model.unsortedCount} selected={selectedCount} />

      {!isMid && (
        <PhoneSheets
          foldersOpen={sheet === "folders"}
          onFoldersOpenChange={open => !open && setSheet(null)}
          detailsOpen={detailsOpen}
          onDetailsOpenChange={setDetailsOpen}
          foldersPanel={foldersPanel}
          infoPanel={infoPanel}
        />
      )}

      {/* The phone's action bar (under 720 px); the selection bar replaces it there while photos are selected. */}
      <MobileActionBar
        viewMode={viewMode}
        currentIndex={Math.max(viewPos, 0)}
        totalPhotos={visible.length}
        selectedCount={viewMode === "grid" ? selectedCount : 0}
        onNavigate={fs.navigatePhoto}
        onOpenFolders={() => setSheet(s => (s === "folders" ? null : "folders"))}
        onToggleView={() => setViewMode(viewMode === "grid" ? "single" : "grid")}
        onClearSelection={fs.clearSelection}
        leaving={closing}
      />

      <FilterPopover
        open={layout.filterOpen}
        onOpenChange={layout.setFilterOpen}
        filter={fs.filter}
        onChange={fs.setFilter}
        folders={fs.folders}
      />

      <CatalogAmbiguityDialog
        ambiguities={fs.catalogAmbiguities}
        onResolve={(id, path) => void fs.resolveCatalogAmbiguity(id, path)}
        onLater={fs.deferCatalogAmbiguities}
      />
      {/* After the ambiguities: which file an entry is decides where the collections' files are. */}
      <CollectionSyncDialog
        plan={fs.catalogAmbiguities.length === 0 && !closing ? fs.collectionPlan : null}
        folders={fs.folders}
        mode={fs.moveMode}
        onApply={() => void fs.applyCollectionChanges()}
        onClose={() => useProjectStore.getState().close?.()}
      />
    </div>
  )
}
