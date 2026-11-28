import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { CheckCheck, FolderOpen, Image as ImageIcon, LayoutGrid, PanelRight } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { Banner } from "@/shared/components/ui/banner"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog"
import { isInsideModal } from "@/shared/lib/modal"
import { cn } from "@/shared/lib/utils"
import { useViewMode } from "@/shared/stores/view-mode.store"
import { useMediaQuery } from "@/shared/lib/useMediaQuery"

import { ContentViewer } from "./ContentViewer"
import { Filmstrip } from "./Filmstrip"
import { GridView } from "./GridView"
import { BatchActionBar } from "./BatchActionBar"
import { FolderManager } from "./FolderManager"
import { ProgressBar } from "./ProgressBar"
import { CatalogAmbiguityDialog } from "./CatalogAmbiguityDialog"
import { MobileActionBar } from "./MobileActionBar"
import { ShortcutHelp } from "./ShortcutHelp"
import { OperationLog } from "./OperationLog"
import { MetadataPanel } from "./MetadataPanel"
import { CatalogPanel } from "./CatalogPanel"
import { Stats } from "./Stats"
import { StatusBar } from "./StatusBar"

import type { FileSystemHook } from "../hooks/useFileSystem"
import { NO_MARKS, catalogShortcut } from "../utils/catalog-marks.utils"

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
  useEffect(() => () => useViewMode.getState().setViewMode("single"), [])
  // The layout follows the width (design-system/components/AppShell), not the pointer: from 1080 px a left
  // panel, the canvas and a right panel; from 720 px the left panel and the canvas, with the right panel
  // floating in from the right when its toolbar button is pressed; below 720 px the phone layout, where the
  // panels are sheets. Each panel renders in one place only.
  const isWide = useMediaQuery("(min-width: 1080px)")
  const isMid = useMediaQuery("(min-width: 720px)")
  const [sheet, setSheet] = useState<"folders" | "info" | null>(null)
  const [infoOpen, setInfoOpen] = useState(false)
  const floatingInfo = infoOpen && isMid && !isWide
  useEffect(() => {
    if (!floatingInfo) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isInsideModal(e.target as HTMLElement | null)) setInfoOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [floatingInfo])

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

  // Images are worth decoding ahead; video is not, and RAW has no URL until it is decoded.
  const previewUrlAt = (index: number) => {
    const p = fs.photos[index]
    return p && p.format.category !== "video" ? p.url : null
  }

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
      {/* NATA gives marks while sorting, so the catalog sits under the folders (design-system MetadataPanel). */}
      {currentPhoto && (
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
        "flex min-h-full flex-col min-[720px]:h-full min-[720px]:min-h-0",
        closing && "animate-fade-out"
      )}
    >
      <div className="relative flex flex-1 flex-col min-[720px]:min-h-0 min-[720px]:flex-row">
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

        {/* Canvas: view toggle + selection controls, progress, viewer / grid, filmstrip */}
        <div
          className={cn(
            "flex min-w-0 flex-1 flex-col gap-3 bg-canvas p-3 pb-[calc(7rem+env(safe-area-inset-bottom))] min-[720px]:min-h-0 min-[720px]:overflow-y-auto min-[720px]:overscroll-contain min-[720px]:pb-3 animate-rise"
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* The view switch where it always was; the top bar and the phone bar have it too. */}
            <div className="flex items-center gap-1" role="group" aria-label={t("editor.viewMode")}>
              <Button
                variant={viewMode === "single" ? "tonal" : "text"}
                color={viewMode === "single" ? "accent" : "neutral"}
                size="small"
                aria-pressed={viewMode === "single"}
                onClick={() => setViewMode("single")}
              >
                <ImageIcon />
                <span className="max-sm:sr-only">{t("editor.single")}</span>
              </Button>
              <Button
                variant={viewMode === "grid" ? "tonal" : "text"}
                color={viewMode === "grid" ? "accent" : "neutral"}
                size="small"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
              >
                <LayoutGrid />
                <span className="max-sm:sr-only">{t("editor.grid")}</span>
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {selectedCount > 0 && (
                <span className="px-1 text-xs text-muted-foreground tabular-nums">
                  {t("editor.selectedCount", { count: selectedCount })}
                </span>
              )}
              {/* Phones: both tool buttons are small text icon buttons (44 px to touch), left-aligned, 4 px apart. */}
              {isMid ? (
                <Button size="small" onClick={fs.selectAllUnsorted} disabled={unsortedCount === 0}>
                  <CheckCheck />
                  {t("editor.selectUnsorted")}
                </Button>
              ) : (
                <Button
                  variant="text"
                  size="small"
                  icon
                  className="pointer-coarse:size-11"
                  label={t("editor.selectUnsorted")}
                  onClick={fs.selectAllUnsorted}
                  disabled={unsortedCount === 0}
                >
                  <CheckCheck />
                </Button>
              )}
              {selectedCount > 0 && (
                <Button variant="text" size="small" onClick={fs.clearSelection}>
                  {t("common.clear")}
                </Button>
              )}
              {!isMid && (
                <Button
                  variant="text"
                  size="small"
                  icon
                  className="pointer-coarse:size-11"
                  label={t("editor.openFolders")}
                  onClick={() => setSheet("folders")}
                >
                  <FolderOpen />
                </Button>
              )}
              {!isWide && !(isMid && viewMode === "single") && (
                <Button
                  variant="text"
                  size="small"
                  icon
                  className="pointer-coarse:size-11"
                  label={t("editor.openInfo")}
                  aria-expanded={isMid ? floatingInfo : undefined}
                  onClick={() => (isMid ? setInfoOpen(open => !open) : setSheet("info"))}
                >
                  <PanelRight />
                </Button>
              )}
            </div>
          </div>

          <ProgressBar current={fs.currentIndex} total={totalPhotos} sorted={sortedCount} />
          {allSorted && <Banner tone="success" title={t("editor.allSorted", { count: totalPhotos })} />}

          {viewMode === "single" ? (
            <>
              <ContentViewer
                photo={currentPhoto}
                currentIndex={fs.currentIndex}
                totalPhotos={totalPhotos}
                currentFolder={fs.getCurrentFolder()}
                rawPreviewUrl={currentRawPreview}
                rawFailed={currentPhoto ? fs.rawFailedKeys.has(currentPhoto.key) : false}
                prevUrl={previewUrlAt(fs.currentIndex - 1)}
                nextUrl={previewUrlAt(fs.currentIndex + 1)}
                onNavigate={fs.navigatePhoto}
                onJumpUnsorted={fs.jumpToNextUnsorted}
                onUndo={fs.undoLastOperation}
                onPreviewError={fs.recreatePreviewUrl}
                onRetryRaw={fs.retryRawDecode}
                detailsToggle={
                  isMid && !isWide
                    ? {
                        label: t("editor.openInfo"),
                        open: floatingInfo,
                        onToggle: () => setInfoOpen(open => !open)
                      }
                    : undefined
                }
                onAssign={(index, shortcut) => {
                  const key = shortcut.toLowerCase()
                  const folder = fs.folders.find(f => f.shortcut?.toLowerCase() === key)
                  if (folder) assignToFolder(index, folder.id)
                }}
              />
            </>
          ) : (
            <GridView
              photos={fs.photos}
              currentIndex={fs.currentIndex}
              selectedKeys={fs.selectedKeys}
              sortedPhotos={fs.sortedPhotos}
              rawPreviewUrls={fs.rawThumbUrls}
              getFolderMeta={fs.getFolderMeta}
              catalogMarks={fs.catalogMarks}
              onOpen={index => {
                fs.goToIndex(index)
                setViewMode("single")
              }}
              onSelect={onSelect}
            />
          )}
          {/* The selection bar floats at the bottom centre of the grid area (a sticky item of the canvas column). */}
          {viewMode === "grid" && isMid && (
            <BatchActionBar
              count={selectedCount}
              folders={fs.folders}
              moveMode={fs.moveMode}
              onAssignFolder={fs.batchAssignToFolder}
              onClear={fs.clearSelection}
            />
          )}
          <ShortcutHelp />
          {/* The strip sits at the bottom of the canvas column, as wide as the column (design-system Filmstrip). */}
          {viewMode === "single" && (
            <Filmstrip
              photos={fs.photos}
              currentIndex={fs.currentIndex}
              sortedPhotos={fs.sortedPhotos}
              rawPreviewUrls={fs.rawThumbUrls}
              getFolderMeta={fs.getFolderMeta}
              catalogMarks={fs.catalogMarks}
              onOpen={fs.goToIndex}
              selectedKeys={fs.selectedKeys}
              onSelect={onSelect}
            />
          )}
        </div>

        {(isWide || floatingInfo) && (
          <aside
            aria-label={t("editor.infoPanel")}
            className={cn(
              "flex w-70 shrink-0 flex-col overscroll-contain overflow-y-auto border-l border-border bg-surface",
              // Between 720 and 1079 px it floats over the canvas from the right: no scrim, Escape or its button closes it.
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
          {/* The folder panel docks above the action bar and is not modal: the photo stays visible and
              the sort keys keep working while it is open (shortcuts only stop for data-modal="true"). */}
          <Dialog modal={false} open={sheet === "folders"} onOpenChange={open => !open && setSheet(null)}>
            <DialogContent
              side="dock"
              dialogClassName="bottom-18"
              className="h-full content-start gap-0 overflow-y-auto overscroll-contain p-0"
            >
              <DialogHeader className="sr-only">
                <DialogTitle>{t("folder.title")}</DialogTitle>
              </DialogHeader>
              {foldersPanel}
            </DialogContent>
          </Dialog>
          <Dialog open={sheet === "info"} onOpenChange={open => !open && setSheet(null)}>
            <DialogContent
              side="bottom"
              className="max-h-[85dvh] content-start gap-0 overflow-y-auto overscroll-contain p-0"
            >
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
        folders={fs.folders}
        moveMode={fs.moveMode}
        viewMode={viewMode}
        currentIndex={fs.currentIndex}
        totalPhotos={totalPhotos}
        selectedCount={viewMode === "grid" ? selectedCount : 0}
        onNavigate={fs.navigatePhoto}
        onOpenFolders={() => setSheet("folders")}
        onToggleView={() => setViewMode(viewMode === "grid" ? "single" : "grid")}
        onAssignFolder={fs.batchAssignToFolder}
        onSortTo={folderId => assignToFolder(fs.currentIndex, folderId)}
        onClearSelection={fs.clearSelection}
        leaving={closing}
      />

      <CatalogAmbiguityDialog
        ambiguities={fs.catalogAmbiguities}
        onResolve={(id, path) => void fs.resolveCatalogAmbiguity(id, path)}
        onLater={fs.deferCatalogAmbiguities}
      />
    </div>
  )
}
