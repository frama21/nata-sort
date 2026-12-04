import { useTranslation } from "react-i18next"
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  FolderOpen,
  FolderPlus,
  Image as ImageIcon,
  LayoutGrid,
  Scissors,
  X
} from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { ActionBar, ActionBarItem } from "@/shared/components/ui/action-bar"
import { DropdownMenu } from "@/shared/components/ui/dropdown-menu"
import type { ViewMode } from "@/shared/stores/view-mode.store"
import { cn } from "@/shared/lib/utils"
import { FolderDot } from "./FolderDot"
import type { MoveMode, SortFolder } from "../types/sorter.types"

/**
 * One-tap sort on a phone (design-system/components/ActionBar, "Sortir satu ketuk (NATA HP)"): a flat row of
 * tonal buttons above the ActionBar, one per folder (colour dot, name, Copy or Move icon), scrolling sideways.
 * Without folders it says so and offers to add one.
 * @returns The row.
 */
const OneTapSort = ({
  folders,
  moveMode,
  onSortTo,
  onOpenFolders,
  animation
}: {
  folders: SortFolder[]
  moveMode: MoveMode
  onSortTo: (folderId: string) => void
  onOpenFolders: () => void
  animation: string
}) => {
  const { t } = useTranslation()
  return (
    <div
      data-slot="one-tap-sort"
      className={cn(
        "fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-(--z-panel) flex touch-pan-x snap-x snap-mandatory scroll-px-3 items-center gap-2 overflow-x-auto overscroll-x-contain border-t border-border bg-surface px-3 py-1.5 [scrollbar-width:none] min-[720px]:hidden",
        animation
      )}
    >
      {folders.length === 0 ? (
        <>
          <p className="min-w-0 flex-1 text-[13px] leading-[18px] text-muted-foreground">
            {t("mobile.addFolder")}
          </p>
          <Button variant="text" size="small" onClick={onOpenFolders}>
            <FolderPlus />
            {t("folder.addAria")}
          </Button>
        </>
      ) : (
        folders.map(folder => (
          <Button
            key={folder.id}
            variant="tonal"
            className="h-11 shrink-0 snap-start gap-2 px-3 text-sm"
            aria-label={t("mobile.sortToAria", { name: folder.name })}
            onClick={() => onSortTo(folder.id)}
          >
            <FolderDot color={folder.color} className="size-2.5" />
            <span className="max-w-32 truncate">{folder.name}</span>
            {moveMode === "cut" ? <Scissors className="size-4" /> : <Copy className="size-4" />}
          </Button>
        ))
      )}
    </div>
  )
}

interface MobileActionBarProps {
  folders: SortFolder[]
  moveMode: MoveMode
  viewMode: ViewMode
  currentIndex: number
  totalPhotos: number
  selectedCount: number
  onNavigate: (direction: "next" | "prev") => void
  /** Opens the folders sheet, where each folder has its Sort button and the first folder is created. */
  onOpenFolders: () => void
  onToggleView: () => void
  onAssignFolder: (folderId: string) => void
  /** One-tap sort: the photo being viewed, or the whole selection when something is selected. */
  onSortTo: (folderId: string) => void
  onClearSelection: () => void
  /** The project is closing: fade the bar away. */
  leaving?: boolean
}

/**
 * The phone's bottom action bar (design-system/components/ActionBar). Normally: Previous, Sort (the main
 * action, it opens the folders sheet), the Single/Grid switch, then Next. With photos selected in the grid it
 * becomes "N selected" with the folder action and Cancel.
 * @returns The bar.
 */
export const MobileActionBar = ({
  folders,
  moveMode,
  viewMode,
  currentIndex,
  totalPhotos,
  selectedCount,
  onNavigate,
  onOpenFolders,
  onToggleView,
  onAssignFolder,
  onSortTo,
  onClearSelection,
  leaving = false
}: MobileActionBarProps) => {
  const { t } = useTranslation()
  const animation = leaving ? "animate-fade-out" : "animate-slide-in-bottom"

  const oneTap = (
    <OneTapSort
      folders={folders}
      moveMode={moveMode}
      onSortTo={onSortTo}
      onOpenFolders={onOpenFolders}
      animation={animation}
    />
  )

  if (selectedCount > 0) {
    const verb = moveMode === "cut" ? t("batch.verbMove") : t("batch.verbCopy")
    return (
      <>
        {oneTap}
        <ActionBar
          label={t("batch.toolbarAria", { count: selectedCount })}
          className={cn("grid-cols-3", animation)}
        >
          <span className="grid place-items-center text-sm font-medium tabular-nums">
            {t("editor.selectedCount", { count: selectedCount })}
          </span>
          {folders.length > 0 ? (
            <DropdownMenu
              side="top"
              label={t("batch.toFolder", { verb })}
              trigger={
                <ActionBarItem
                  primary
                  icon={moveMode === "cut" ? <Scissors /> : <Copy />}
                  label={t("batch.toFolder", { verb })}
                />
              }
              items={folders.map(folder => ({
                label: folder.name,
                icon: <FolderDot color={folder.color} />,
                onSelect: () => onAssignFolder(folder.id)
              }))}
            />
          ) : (
            <ActionBarItem primary icon={<FolderOpen />} label={t("mobile.sort")} onClick={onOpenFolders} />
          )}
          <ActionBarItem icon={<X />} label={t("batch.cancel")} onClick={onClearSelection} />
        </ActionBar>
      </>
    )
  }

  return (
    <>
      {oneTap}
      <ActionBar label={t("mobile.actionsAria")} className={animation}>
        <ActionBarItem
          icon={<ChevronLeft />}
          label={t("mobile.prev")}
          disabled={currentIndex === 0}
          onClick={() => onNavigate("prev")}
        />
        <ActionBarItem primary icon={<FolderOpen />} label={t("mobile.sort")} onClick={onOpenFolders} />
        <ActionBarItem
          icon={viewMode === "grid" ? <ImageIcon /> : <LayoutGrid />}
          label={viewMode === "grid" ? t("editor.single") : t("editor.grid")}
          onClick={onToggleView}
        />
        <ActionBarItem
          icon={<ChevronRight />}
          label={t("mobile.next")}
          disabled={currentIndex === totalPhotos - 1}
          onClick={() => onNavigate("next")}
        />
      </ActionBar>
    </>
  )
}
