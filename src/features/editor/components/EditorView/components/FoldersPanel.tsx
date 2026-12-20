import { CatalogPanel } from "@/features/catalog"
import { FolderManager } from "@/features/folders"
import { NO_MARKS } from "@/core/catalog"

import type { FoldersPanelProps } from "../types"

/**
 * The folders to sort into and, from 720 px up, the catalog marks of the current photo under them (design-system
 * MetadataPanel). On a phone the marks are the icon rows above the strip, so the folders sheet is only the folders.
 * @returns The panel's content.
 */
export const FoldersPanel = ({ fs, model, isMid }: FoldersPanelProps) => {
  const { currentPhoto, folderCounts, assignToFolder } = model
  return (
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
      {/* NATA gives marks while sorting, so the catalog sits under the folders. */}
      {isMid && currentPhoto && (
        <CatalogPanel
          marks={fs.catalogMarks.get(currentPhoto.key) ?? NO_MARKS}
          writable={fs.catalogWritable}
          onAction={fs.applyCatalogAction}
        />
      )}
    </>
  )
}
