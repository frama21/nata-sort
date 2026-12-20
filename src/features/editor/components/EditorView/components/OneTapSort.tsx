import { useTranslation } from "react-i18next"
import { Copy, FolderPlus, Scissors } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { FolderDot } from "@/shared/components/ui/folder-dot"

import type { OneTapSortProps } from "../types"

/**
 * One-tap sort on a phone (design-system/components/ActionBar, "Sortir satu ketuk (NATA HP)"): a flat row of
 * tonal buttons, one per folder (colour dot, name, Copy or Move icon), scrolling sideways. The single view puts it
 * right under the filmstrip, the grid's selection dock puts it under the marks.
 * Without folders it says so and offers to add one.
 * @returns The row.
 */
export const OneTapSort = ({ folders, moveMode, onSortTo, onOpenFolders }: OneTapSortProps) => {
  const { t } = useTranslation()
  return (
    <div
      data-slot="one-tap-sort"
      className="flex touch-pan-x snap-x snap-mandatory scroll-px-3 items-center gap-2 overflow-x-auto overscroll-x-contain py-1.5 [scrollbar-width:none]"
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
