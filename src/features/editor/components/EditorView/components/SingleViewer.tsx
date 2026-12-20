import { ContentViewer } from "@/features/viewer"
import { MarksBar } from "@/features/catalog"
import { NO_MARKS } from "@/core/catalog"

import type { SingleViewerProps } from "../types"
import { NoMatchState } from "./NoMatchState"

/**
 * The single view's photo: the viewer, or the empty state when the filter lets nothing through. On a phone the
 * marks are laid over the photo's lower edge (a portrait photo then fills the whole area).
 * @returns The viewer.
 */
export const SingleViewer = ({ fs, layout, model, photoWindow }: SingleViewerProps) => {
  const { currentPhoto, visible, totalPhotos, viewPos, resetFilter, assignToFolder } = model
  if (model.noMatch) return <NoMatchState onReset={resetFilter} />
  const marksOverlay = !layout.isMid && currentPhoto && (
    <MarksBar
      marks={fs.catalogMarks.get(currentPhoto.key) ?? NO_MARKS}
      writable={fs.catalogWritable}
      onAction={fs.applyCatalogAction}
      shown={visible.length}
      total={totalPhotos}
      onReset={resetFilter}
    />
  )
  return (
    <ContentViewer
      photo={currentPhoto}
      currentIndex={Math.max(viewPos, 0)}
      totalPhotos={visible.length}
      currentFolder={fs.getCurrentFolder()}
      rawPreviewUrl={model.currentRawPreview}
      rawFailed={currentPhoto ? fs.rawFailedKeys.has(currentPhoto.key) : false}
      warmUrls={photoWindow.warmUrls}
      warmOnce={photoWindow.warmOnce}
      overlay={marksOverlay || undefined}
      onZoomedChange={layout.setZoomed}
      placeholderUrl={photoWindow.placeholderUrl}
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
}
