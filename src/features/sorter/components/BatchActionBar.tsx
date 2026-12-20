import { useTranslation } from "react-i18next"

import { DropdownMenu } from "@/shared/components/ui/dropdown-menu"
import { SelectionBar } from "@/shared/components/ui/selection-bar"
import { FolderDot } from "@/shared/components/ui/folder-dot"
import type { MoveMode, SortFolder } from "@/core/project"

interface BatchActionBarProps {
  count: number
  folders: SortFolder[]
  moveMode: MoveMode
  onAssignFolder: (folderId: string) => void
  onClear: () => void
}

/**
 * The selection bar of the grid (design-system/components/SelectionBar): "N selected", one action that opens
 * the list of folders to copy or move the selection into, and a button that clears the selection.
 * @returns The bar, or nothing when no photo is selected.
 */
export const BatchActionBar = ({ count, folders, moveMode, onAssignFolder, onClear }: BatchActionBarProps) => {
  const { t } = useTranslation()
  if (count === 0) return null
  const verb = moveMode === "cut" ? t("batch.verbMove") : t("batch.verbCopy")

  return (
    <SelectionBar
      countLabel={t("editor.selectedCount", { count })}
      clearLabel={t("batch.clearAria")}
      onClear={onClear}
    >
      {folders.length > 0 ? (
        <DropdownMenu
          side="top"
          label={t("batch.toolbarAria", { count })}
          text={t("batch.toFolder", { verb })}
          items={folders.map(folder => ({
            label: folder.name,
            icon: <FolderDot color={folder.color} />,
            kbd: folder.shortcut ? folder.shortcut.toUpperCase() : undefined,
            onSelect: () => onAssignFolder(folder.id)
          }))}
        />
      ) : (
        <span className="text-xs text-muted-foreground">{t("batch.createFolderPrompt")}</span>
      )}
    </SelectionBar>
  )
}
