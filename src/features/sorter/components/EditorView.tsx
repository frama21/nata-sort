import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"

import { ChevronDown, ChevronUp, SearchX } from "lucide-react"

import { Banner } from "@/shared/components/ui/banner"
import { Button } from "@/shared/components/ui/button"
import { EmptyState } from "@/shared/components/ui/empty-state"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog"
import { WithTooltip } from "@/shared/components/ui/tooltip"
import { isInsideModal } from "@/shared/lib/modal"
import { cn } from "@/shared/lib/utils"
import { useProjectStore } from "@/shared/stores/project.store"
import { useViewMode } from "@/shared/stores/view-mode.store"
import { useMediaQuery } from "@/shared/lib/useMediaQuery"

import { ContentViewer } from "./ContentViewer"
import { FilterPopover, FilterSummary } from "./FilterBar"
import { MarksBar } from "./MarksBar"
import { SelectionDock } from "./SelectionDock"
import { photoUrl, retainPhotoUrls } from "@/shared/lib/photo-url"
import { Filmstrip } from "./Filmstrip"
import { GridView } from "./GridView"
import { BatchActionBar } from "./BatchActionBar"
import { FolderManager } from "./FolderManager"
import { ProgressBar } from "./ProgressBar"
import { CatalogAmbiguityDialog } from "./CatalogAmbiguityDialog"
import { CatalogDamageBanner } from "./CatalogDamageBanner"
import { ExternalChangeBanner } from "./ExternalChangeBanner"
import { CollectionSyncDialog } from "./CollectionSyncDialog"
import { MobileActionBar, OneTapSort } from "./MobileActionBar"
import { ShortcutHelp } from "./ShortcutHelp"
import { OperationLog } from "./OperationLog"
import { MetadataPanel } from "./MetadataPanel"
import { CatalogPanel } from "./CatalogPanel"
import { Stats } from "./Stats"
import { StatusBar } from "./StatusBar"

import type { FileSystemHook } from "@/shared/types/file-system.types"
import { AHEAD, NO_FILTER, activeFilterCount, isFiltering, navWindow } from "@/core/session"
import { NO_MARKS } from "@/core/catalog"
import { catalogShortcut } from "@/shared/lib/catalog-marks"

/** From this many megapixels a photo counts as big (see the preparation window). */
const BIG_PHOTO_MP = 12

/** Filmstrip cells kept on each side of the current photo (the strip mounts about this many, with its overscan). */
const FILMSTRIP_KEPT = 16

interface EditorViewProps {
  fs: FileSystemHook
  /** The project is being closed: the panels play their exit and nothing is clickable. */
  closing?: boolean
}

/**
 * The main sorting workspace, shown once a folder is open. Desktop: a folders panel
 * (left), the photo viewer / grid on a canvas (centre), a details panel (right) and a
 * status bar. Phones/tablets: one column, with both panels in sheets and the
 * mobile/batch action bars. Owns the local view-mode toggle and the
 * grid-only selection shortcuts; all session state comes from the `fs`
 * controller passed in by the app shell.
 */
export const EditorView = ({ fs, closing = false }: EditorViewProps) => {
  const { t } = useTranslation()
  // The Single/Grid switch is in the top bar on wide screens (a store both read); the buttons below
  // are the phone and tablet version of it.
  const viewMode = useViewMode(s => s.viewMode)
  const setViewMode = useViewMode(s => s.setViewMode)
  useEffect(
    () => () => {
      useViewMode.getState().setViewMode("single")
      useViewMode.getState().setDetailsOpen(false)
      useViewMode.getState().setFilterOpen(false)
      useViewMode.getState().setFilmstripOpen(true)
      useViewMode.getState().setFilterCount(0)
    },
    []
  )
  // The top bar's Filter button opens the filter menu, rendered below, and shows how many filters are on.
  const filmstripOpen = useViewMode(s => s.filmstripOpen)
  const setFilmstripOpen = useViewMode(s => s.setFilmstripOpen)
  const filterOpen = useViewMode(s => s.filterOpen)
  const setFilterOpen = useViewMode(s => s.setFilterOpen)
  const filterCount = activeFilterCount(fs.filter)
  useEffect(() => useViewMode.getState().setFilterCount(filterCount), [filterCount])
  // Phones: the details sheet opens from the top bar (design-system TopBar, Info on a phone).
  const detailsOpen = useViewMode(s => s.detailsOpen)
  const setDetailsOpen = useViewMode(s => s.setDetailsOpen)
  // The layout follows the width (design-system/components/AppShell), not the pointer: from 1080 px a left
  // panel, the canvas and a right panel; from 720 px the left panel and the canvas, with the right panel
  // floating in from the right when its toolbar button is pressed; below 720 px the phone layout, where the
  // panels are sheets. Each panel renders in one place only.
  const isWide = useMediaQuery("(min-width: 1080px)")
  const isMid = useMediaQuery("(min-width: 720px)")
  // Zoomed past the fitted photo: on a phone the strip steps aside and the photo takes its room.
  const [zoomed, setZoomed] = useState(false)
  const [sheet, setSheet] = useState<"folders" | null>(null)
  // Below 1080 px the details open from the help menu: a floating right panel from 720 px, a sheet below.
  const floatingInfo = detailsOpen && isMid && !isWide
  useEffect(() => {
    if (!floatingInfo) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isInsideModal(e.target as HTMLElement | null)) setDetailsOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [floatingInfo, setDetailsOpen])

  const baseCurrentPhoto = fs.getCurrentPhoto()
  const totalPhotos = fs.photos.length
  const selectedCount = fs.selectedKeys.size

  // Count photos that still need sorting (mappings can outnumber photos if
  // files were deleted on disk, so derive from the live photo list).
  const unsortedCount = fs.photos.filter(p => !fs.sortedPhotos[p.key]).length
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
    currentPhoto && currentPhoto.format.category === "raw" ? fs.rawPreviewUrls.get(currentPhoto.key) || null : null

  // The filter only narrows the view: the viewer, the grid and the strip show (and count) the photos in view.
  const { visible } = fs
  const inView = visible.map(i => fs.photos[i])
  const viewPos = visible.indexOf(fs.currentIndex) // -1 when the current photo is out of view
  const noMatch = totalPhotos > 0 && visible.length === 0
  const resetFilter = () => fs.setFilter(NO_FILTER)
  // The photo that decides a toggle of the selection's marks: the one in view if it is selected, else the first selected.
  const selectedPhotos = fs.photos.filter(p => fs.selectedKeys.has(p.key))
  const selectionLead = selectedPhotos.find(p => p.key === baseCurrentPhoto?.key) ?? selectedPhotos[0]
  // Single view: on a phone there is no catalog panel beside the photo, so the row above the strip marks the photo
  // (rating, label, flag). From 720 px up the left panel has those, so nothing repeats them here: only, while a
  // filter set in the grid narrows the view, its count and Reset (the filter itself is the grid's).
  const filterBar = isMid && isFiltering(fs.filter) && (
    <div className="mt-auto flex min-h-10 shrink-0 items-center">
      <FilterSummary filtering shown={visible.length} total={totalPhotos} onReset={resetFilter} />
    </div>
  )
  // On a phone the marks are laid over the photo's lower edge (a portrait photo then fills the whole area).
  const marksOverlay = !isMid && currentPhoto && (
    <MarksBar
      marks={fs.catalogMarks.get(currentPhoto.key) ?? NO_MARKS}
      writable={fs.catalogWritable}
      onAction={fs.applyCatalogAction}
      shown={visible.length}
      total={totalPhotos}
      onReset={resetFilter}
    />
  )
  const noMatchState = (
    <EmptyState
      icon={<SearchX />}
      title={t("filter.emptyTitle")}
      action={<Button onClick={resetFilter}>{t("filter.emptyReset")}</Button>}
      className="min-h-48 flex-1"
    >
      {t("filter.emptyBody")}
    </EmptyState>
  )

  // Images are worth decoding ahead; video is not, and RAW has no URL until it is decoded.
  const previewUrlAt = (index: number | null) => {
    const p = index === null ? undefined : fs.photos[index]
    return p && p.format.category !== "video" ? photoUrl(p) : null
  }
  // The window around the current photo, most urgent first (the current one is already on screen).
  // A decoded photo takes 4 bytes a pixel (24 MP is about 96 MB) and the browser keeps little decoded image data, so for
  // big photos a longer window only makes decodes fight the one in view: they look one ahead, as before.
  const lookahead = (currentPhoto?.metadata?.megapixels ?? 0) >= BIG_PHOTO_MP ? 1 : AHEAD
  const windowIndices = navWindow(visible, fs.currentIndex, fs.navDirection, lookahead)
  const warmUrls = windowIndices
    .slice(1)
    .map(previewUrlAt)
    .filter((u): u is string => u !== null)
  // Preview URLs are let go outside what is on screen: the window the viewer prepares, and the filmstrip cells around
  // the current photo (they show the same URL, so the browser decodes each photo once). Only when the window moves
  // or the photos change.
  const windowKey = windowIndices.join(",")
  const { photos } = fs
  const at = visible.indexOf(fs.currentIndex)
  useEffect(() => {
    // The grid's cells show the same URLs; they all stay while it is open.
    if (viewMode === "grid") return
    const keep = new Set<File>()
    for (const i of windowKey.split(",")) {
      const p = photos[Number(i)]
      if (p) keep.add(p.file)
    }
    if (at >= 0)
      for (let k = Math.max(0, at - FILMSTRIP_KEPT); k <= Math.min(visible.length - 1, at + FILMSTRIP_KEPT); k++) {
        const file = photos[visible[k]]?.file
        if (file) keep.add(file)
      }
    retainPhotoUrls(keep)
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- `visible` is a new array each render; its length and `at` say when it matters
  }, [windowKey, photos, at, visible.length, viewMode])
  // A far jump (more than one place in the list, or to or from a photo out of view) to a RAW shows its small thumbnail
  // while the preview is still being made. A step to the next photo keeps the previous one on screen instead.
  const position = visible.indexOf(fs.currentIndex)
  const [lastPosition, setLastPosition] = useState(position)
  const [farJump, setFarJump] = useState(false)
  if (position !== lastPosition) {
    setLastPosition(position)
    setFarJump(position < 0 || lastPosition < 0 || Math.abs(position - lastPosition) > 1)
  }
  const placeholderUrl =
    farJump && currentPhoto?.format.category === "raw" ? (fs.rawThumbUrls.get(currentPhoto.key) ?? null) : null

  // With a multi-selection active, sorting (folder button or shortcut) applies to
  // the WHOLE selection; otherwise it sorts just the given (current) photo.
  const onSelect = (index: number, mode: "toggle" | "range") =>
    mode === "range" ? fs.selectRangeTo(index) : fs.toggleSelect(index)

  const assignToFolder = (index: number, folderId: string) =>
    fs.selectedKeys.size > 0 ? fs.batchAssignToFolder(folderId) : fs.assignPhotoToFolder(index, folderId)

  // Grid-only shortcuts: Ctrl/Cmd+A toggles select-all, Escape clears selection.
  const { toggleSelectAll, clearSelection } = fs
  useEffect(() => {
    if (viewMode !== "grid") return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const t = e.target as HTMLElement | null
      if (isInsideModal(t)) return
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return
      if ((e.ctrlKey || e.metaKey) && (e.key === "a" || e.key === "A")) {
        e.preventDefault()
        toggleSelectAll()
      } else if (e.key === "Escape") {
        clearSelection()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [viewMode, toggleSelectAll, clearSelection])

  // Catalog shortcuts (rating, label, flag) work in the viewer, the grid and the filmstrip, never while typing.
  const { applyCatalogAction } = fs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const action = catalogShortcut(e)
      if (action) applyCatalogAction(action)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [applyCatalogAction])

  // How many photos each folder holds, for the folder rows.
  const folderCounts: Record<string, number> = {}
  for (const folderId of Object.values(fs.sortedPhotos)) folderCounts[folderId] = (folderCounts[folderId] ?? 0) + 1

  const foldersPanel = (
    <>
      <FolderManager
        folders={fs.folders}
        moveMode={fs.moveMode}
        onAdd={fs.addFolder}
        onRemove={fs.removeFolder}
        onSetShortcut={fs.setFolderShortcut}
        onSetColor={fs.setFolderColor}
        counts={folderCounts}
        onAssign={assignToFolder}
        onMoveModeChange={fs.setMoveMode}
        currentIndex={fs.currentIndex}
        canUndo={fs.canUndo}
        onUndo={fs.undoLastOperation}
        onJumpUnsorted={fs.jumpToNextUnsorted}
      />
      {/* NATA gives marks while sorting, so the catalog sits under the folders (design-system MetadataPanel). On a
          phone the marks are the icon rows above the strip, so the folders sheet is only the folders. */}
      {isMid && currentPhoto && (
        <CatalogPanel
          marks={fs.catalogMarks.get(currentPhoto.key) ?? NO_MARKS}
          writable={fs.catalogWritable}
          onAction={fs.applyCatalogAction}
        />
      )}
    </>
  )

  const infoPanel = (
    <>
      <MetadataPanel photo={currentPhoto} />
      <OperationLog operations={fs.operations} />
      <Stats totalPhotos={totalPhotos} sortedCount={sortedCount} stats={fs.getOperationStats()} />
    </>
  )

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
          <ProgressBar current={fs.currentIndex} total={totalPhotos} sorted={sortedCount} />
          {allSorted && <Banner tone="success" title={t("editor.allSorted", { count: totalPhotos })} />}

          {viewMode === "single" ? (
            noMatch ? (
              noMatchState
            ) : (
              <ContentViewer
                photo={currentPhoto}
                currentIndex={Math.max(viewPos, 0)}
                totalPhotos={visible.length}
                currentFolder={fs.getCurrentFolder()}
                rawPreviewUrl={currentRawPreview}
                rawFailed={currentPhoto ? fs.rawFailedKeys.has(currentPhoto.key) : false}
                warmUrls={warmUrls}
                warmOnce={lookahead > 1}
                overlay={marksOverlay || undefined}
                onZoomedChange={setZoomed}
                placeholderUrl={placeholderUrl}
                onNavigate={fs.navigatePhoto}
                onJumpUnsorted={fs.jumpToNextUnsorted}
                onUndo={fs.undoLastOperation}
                onPreviewError={fs.recreatePreviewUrl}
                onRetryRaw={fs.retryRawDecode}
                onRequestFullRaw={fs.requestFullRaw}
                onAssign={(_, shortcut) => {
                  const key = shortcut.toLowerCase()
                  const folder = fs.folders.find(f => f.shortcut?.toLowerCase() === key)
                  if (folder) assignToFolder(fs.currentIndex, folder.id)
                }}
              />
            )
          ) : (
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
                {noMatch ? (
                  noMatchState
                ) : (
                  <GridView
                    photos={inView}
                    currentIndex={viewPos}
                    selectedKeys={fs.selectedKeys}
                    sortedPhotos={fs.sortedPhotos}
                    rawPreviewUrls={fs.rawThumbUrls}
                    getFolderMeta={fs.getFolderMeta}
                    catalogMarks={fs.catalogMarks}
                    onOpen={index => {
                      fs.goToIndex(visible[index])
                      setViewMode("single")
                    }}
                    onSelect={(index, mode) => onSelect(visible[index], mode)}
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
                  marks={(selectionLead && fs.catalogMarks.get(selectionLead.key)) || NO_MARKS}
                  writable={fs.catalogWritable}
                  onMark={fs.applyCatalogAction}
                  folders={fs.folders}
                  moveMode={fs.moveMode}
                  onSortTo={folderId => assignToFolder(fs.currentIndex, folderId)}
                  onOpenFolders={() => setSheet("folders")}
                />
              )}
            </>
          )}
          <ShortcutHelp />
          {/* The strip sits at the bottom of the canvas column, as wide as the column (design-system Filmstrip). */}
          {viewMode === "single" && filterBar}
          {/* Phone: a small round button at the right edge of the photo's lower corner hides and shows the strip. It
              takes no height of its own, so the photo keeps the room a handle row would use. */}
          {viewMode === "single" && !isMid && (
            <div className={cn("relative -mx-3 -mt-3 h-0 shrink-0", zoomed && "hidden")}>
              <WithTooltip
                label={t(filmstripOpen ? "filmstrip.hide" : "filmstrip.show")}
                side="top"
                openOnFocus={false}
              >
                <button
                  type="button"
                  data-slot="filmstrip-toggle"
                  aria-expanded={filmstripOpen}
                  aria-label={t(filmstripOpen ? "filmstrip.hide" : "filmstrip.show")}
                  onClick={() => setFilmstripOpen(!filmstripOpen)}
                  className="focus-ring absolute right-3 bottom-1 z-10 flex size-7 cursor-pointer items-center justify-center rounded-full border border-border bg-surface-raised text-muted-foreground shadow-e1 active:text-foreground"
                >
                  {filmstripOpen ? (
                    <ChevronDown aria-hidden className="size-4" />
                  ) : (
                    <ChevronUp aria-hidden className="size-4" />
                  )}
                </button>
              </WithTooltip>
            </div>
          )}
          {viewMode === "single" && (isMid || filmstripOpen) && (
            <Filmstrip
              // On a phone the handle, the strip and the folder row form one block: no column gap between them.
              className={cn("shrink-0", isMid ? "mt-0" : "-mt-3", !isMid && zoomed && "hidden")}
              photos={inView}
              currentIndex={viewPos}
              sortedPhotos={fs.sortedPhotos}
              rawPreviewUrls={fs.rawThumbUrls}
              getFolderMeta={fs.getFolderMeta}
              catalogMarks={fs.catalogMarks}
              onOpen={index => fs.goToIndex(visible[index])}
              selectedKeys={fs.selectedKeys}
              onSelect={(index, mode) => onSelect(visible[index], mode)}
            />
          )}
          {viewMode === "single" && !isMid && (
            <div className="-mx-3 -mt-3 shrink-0 border-t border-border bg-surface px-3">
              <OneTapSort
                folders={fs.folders}
                moveMode={fs.moveMode}
                onSortTo={folderId => assignToFolder(fs.currentIndex, folderId)}
                onOpenFolders={() => setSheet("folders")}
              />
            </div>
          )}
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

      <StatusBar total={totalPhotos} unsorted={unsortedCount} selected={selectedCount} />

      {!isMid && (
        <>
          {/* The folder panel docks flush on the action bar (56 px + safe area, which the bar pads) and is
              not modal: the photo stays visible, the bar's buttons work (Sort toggles the panel) and the
              sort keys keep working while it is open (shortcuts only stop for data-modal="true"). */}
          <Dialog modal={false} open={sheet === "folders"} onOpenChange={open => !open && setSheet(null)}>
            <DialogContent
              side="dock"
              // As tall as the folders need, up to the dock's usual share of the screen (it scrolls beyond that).
              dialogClassName="bottom-[calc(3.5rem+env(safe-area-inset-bottom))] h-auto max-h-[60dvh] pb-0 [@media(max-height:759px)]:h-auto [@media(max-height:759px)]:max-h-[50dvh]"
              className="content-start gap-0 p-0"
            >
              <DialogHeader className="sr-only">
                <DialogTitle>{t("folder.title")}</DialogTitle>
              </DialogHeader>
              {foldersPanel}
            </DialogContent>
          </Dialog>
          <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
            <DialogContent side="bottom" className="max-h-[85dvh] content-start gap-0 p-0">
              <DialogHeader className="sr-only">
                <DialogTitle>{t("editor.infoPanel")}</DialogTitle>
              </DialogHeader>
              {infoPanel}
            </DialogContent>
          </Dialog>
        </>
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
        open={filterOpen}
        onOpenChange={setFilterOpen}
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
