import { useTranslation } from "react-i18next"
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  FolderOpen,
  Image as ImageIcon,
  LayoutGrid,
  Scissors,
  X
} from "lucide-react"

import { ActionBar, ActionBarItem } from "@/shared/components/ui/action-bar"
import { DropdownMenu } from "@/shared/components/ui/dropdown-menu"
import type { ViewMode } from "@/shared/stores/view-mode.store"
import { cn } from "@/shared/lib/utils"
import { FolderDot } from "./FolderDot"
import type { MoveMode, SortFolder } from "../types/sorter.types"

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
  onClearSelection: () => void
  /** The project is closing: fade the bar away. */
  leaving?: boolean
}

/**
 * The phone's bottom action bar (design-system/components/ActionBar). Normally: Previous, Sort (the main
 * action, it opens the folders sheet), Next, and the Single/Grid switch. With photos selected in the grid it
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
  onClearSelection,
  leaving = false
}: MobileActionBarProps) => {
  const { t } = useTranslation()
  const animation = leaving ? "animate-fade-out" : "animate-slide-in-bottom"

  if (selectedCount > 0) {
    const verb = moveMode === "cut" ? t("batch.verbMove") : t("batch.verbCopy")
    return (
      <ActionBar label={t("batch.toolbarAria", { count: selectedCount })} className={cn("grid-cols-3", animation)}>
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
    )
  }

  return (
    <ActionBar label={t("mobile.actionsAria")} className={animation}>
      <ActionBarItem
        icon={<ChevronLeft />}
        label={t("mobile.prev")}
        disabled={currentIndex === 0}
        onClick={() => onNavigate("prev")}
      />
      <ActionBarItem primary icon={<FolderOpen />} label={t("mobile.sort")} onClick={onOpenFolders} />
      <ActionBarItem
        icon={<ChevronRight />}
        label={t("mobile.next")}
        disabled={currentIndex === totalPhotos - 1}
        onClick={() => onNavigate("next")}
      />
      <ActionBarItem
        icon={viewMode === "grid" ? <ImageIcon /> : <LayoutGrid />}
        label={viewMode === "grid" ? t("editor.single") : t("editor.grid")}
        onClick={onToggleView}
      />
    </ActionBar>
  )
}
