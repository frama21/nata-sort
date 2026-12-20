import { Keyboard, Palette, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DropdownMenu } from "@/shared/components/ui/dropdown-menu"
import { FolderDot } from "@/shared/components/ui/folder-dot"
import { Kbd } from "@/shared/components/ui/kbd"
import { WithTooltip } from "@/shared/components/ui/tooltip"
import { cn } from "@/shared/lib/utils"

import type { FolderRowProps } from "../types"
import { FolderColorPopover } from "./FolderColorPopover"

/**
 * One folder in the list: the sort button, the shortcut badge and the ⋮ menu (shortcut, colour, delete).
 * @returns The list item.
 */
export const FolderRow = ({
  folder,
  count,
  recording,
  colouring,
  onSort,
  onToggleRecording,
  onColouringChange,
  onPickColor,
  onDelete
}: FolderRowProps) => {
  const { t } = useTranslation()
  return (
    <li className="group flex h-10 animate-rise items-center rounded-md transition-colors duration-(--dur-fast) hover:bg-surface-hover">
      {/* The row sorts the photo being viewed into this folder; nothing else in it is a button except the menu. */}
      <button
        type="button"
        onClick={onSort}
        aria-label={t("folder.sortToAria", { name: folder.name })}
        className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-md pl-2 text-left outline-none focus-ring-inset"
      >
        <FolderDot color={folder.color} className="size-3.5 rounded-[3px]" />
        <span className="min-w-0 flex-1 truncate text-sm">{folder.name}</span>
        <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
      </button>
      {/* The shortcut badge records a new key when clicked (a sibling of the row button, so no button sits in a button). */}
      <WithTooltip label={folder.shortcut ? t("folder.editShortcutTitle") : t("folder.setShortcutHint")}>
        <button
          type="button"
          onClick={onToggleRecording}
          aria-label={t("folder.editShortcutAria", { name: folder.name })}
          className="mx-1 flex h-full shrink-0 cursor-pointer items-center rounded-md px-1 text-xs outline-none focus-ring-inset"
        >
          {recording ? (
            <span className="font-medium">{t("folder.recordingShort")}</span>
          ) : (
            <Kbd className={cn(!folder.shortcut && "border border-dashed border-border-strong bg-transparent")}>
              {folder.shortcut ? folder.shortcut.toUpperCase() : "•"}
            </Kbd>
          )}
        </button>
      </WithTooltip>
      <FolderColorPopover
        open={colouring}
        onOpenChange={onColouringChange}
        current={folder.color}
        onPick={onPickColor}
      >
        <DropdownMenu
          label={t("folder.actionsAria", { name: folder.name })}
          items={[
            { label: t("folder.changeShortcut"), icon: <Keyboard />, onSelect: onToggleRecording },
            { label: t("folder.changeColor"), icon: <Palette />, onSelect: () => onColouringChange(true) },
            { label: t("folder.delete"), icon: <Trash2 />, destructive: true, onSelect: onDelete }
          ]}
        />
      </FolderColorPopover>
    </li>
  )
}
