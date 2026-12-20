import { useTranslation } from "react-i18next"
import { ChevronLeft, ChevronRight, FolderOpen, Image as ImageIcon, LayoutGrid, X } from "lucide-react"

import { ActionBar, ActionBarItem } from "@/shared/components/ui/action-bar"
import { cn } from "@/shared/lib/utils"

import type { MobileActionBarProps } from "../types"

/**
 * The phone's bottom action bar (design-system/components/ActionBar). Normally: Previous, Sort (the main
 * action, it opens the folders sheet), the Single/Grid switch, then Next. With photos selected in the grid it
 * becomes "N selected" with the folder action and Cancel.
 * @returns The bar.
 */
export const MobileActionBar = ({
  viewMode,
  currentIndex,
  totalPhotos,
  selectedCount,
  onNavigate,
  onOpenFolders,
  onToggleView,
  onClearSelection,
  leaving = false
}: MobileActionBarProps) => {
  const { t } = useTranslation()
  const animation = leaving ? "animate-fade-out" : "animate-slide-in-bottom"

  if (selectedCount > 0) {
    return (
      <>
        <ActionBar
          label={t("batch.toolbarAria", { count: selectedCount })}
          className={cn("grid-cols-3", animation)}
        >
          <span className="grid place-items-center text-sm font-medium tabular-nums">
            {t("editor.selectedCount", { count: selectedCount })}
          </span>
          {/* The same Sort as the bar's: the folders sheet, where the move mode (Copy or Cut) is changed. */}
          <ActionBarItem primary icon={<FolderOpen />} label={t("mobile.sort")} onClick={onOpenFolders} />
          <ActionBarItem icon={<X />} label={t("batch.cancel")} onClick={onClearSelection} />
        </ActionBar>
      </>
    )
  }

  return (
    <>
      <ActionBar label={t("mobile.actionsAria")} className={animation}>
        {/* Stepping between photos is for the single view; the grid is for acting on many, so it has no Previous or Next. */}
        {viewMode === "single" && (
          <ActionBarItem
            icon={<ChevronLeft />}
            label={t("mobile.prev")}
            disabled={currentIndex === 0}
            onClick={() => onNavigate("prev")}
          />
        )}
        <ActionBarItem primary icon={<FolderOpen />} label={t("mobile.sort")} onClick={onOpenFolders} />
        <ActionBarItem
          icon={viewMode === "grid" ? <ImageIcon /> : <LayoutGrid />}
          label={viewMode === "grid" ? t("editor.single") : t("editor.grid")}
          onClick={onToggleView}
        />
        {viewMode === "single" && (
          <ActionBarItem
            icon={<ChevronRight />}
            label={t("mobile.next")}
            disabled={currentIndex === totalPhotos - 1}
            onClick={() => onNavigate("next")}
          />
        )}
      </ActionBar>
    </>
  )
}
