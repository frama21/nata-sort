import { FolderOpen } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import { ConfirmDialog } from "@/shared/components/ui/confirm-dialog"
import { PanelSection } from "@/shared/components/ui/panel-section"

import { AddFolderForm, FolderRow, MoveModeSection } from "./components"
import { useFolderManager } from "./hooks"
import type { FolderManagerProps } from "./types"

/**
 * The folder panel: the copy/cut switch, the new-folder field, the folder list (sort, shortcut, colour, delete)
 * and the undo / jump-to-unsorted actions.
 * @returns The folder section.
 */
export const FolderManager = ({
  folders,
  moveMode,
  onAdd,
  onRemove,
  onSetShortcut,
  onSetColor,
  counts,
  onAssign,
  onMoveModeChange,
  currentIndex,
  canUndo,
  onUndo,
  onJumpUnsorted
}: FolderManagerProps) => {
  const { t } = useTranslation()
  const m = useFolderManager({ folders, onAdd, onSetShortcut })

  return (
    <PanelSection icon={<FolderOpen />} title={t("folder.title")} trailing={<Badge>{folders.length}</Badge>}>
      <div className="space-y-5">
        <MoveModeSection moveMode={moveMode} onMoveModeChange={onMoveModeChange} />
        <AddFolderForm
          name={m.newFolderName}
          error={m.nameError}
          onNameChange={m.changeName}
          onAdd={m.handleAdd}
        />

        {/* Folder list */}
        {folders.length === 0 ? (
          // Plain text on purpose: a dashed box with an icon reads as a drop zone for uploading.
          <p className="px-1 py-2 text-center text-xs leading-5 text-muted-foreground">{t("folder.empty")}</p>
        ) : (
          <ul className="-mx-2 flex flex-col" aria-label={t("folder.listAria")}>
            {folders.map(folder => (
              <FolderRow
                key={folder.id}
                folder={folder}
                count={counts[folder.id] ?? 0}
                recording={m.recordingId === folder.id}
                colouring={m.colouringId === folder.id}
                onSort={() => onAssign(currentIndex, folder.id)}
                onToggleRecording={() => m.toggleRecording(folder.id)}
                onColouringChange={open => m.setColouringId(open ? folder.id : null)}
                onPickColor={color => void onSetColor(folder.id, color)}
                onDelete={() => m.setRemoving(folder)}
              />
            ))}
          </ul>
        )}
        {/* Shown while some folder has no key yet (it used to sit under that folder's name). */}
        {folders.some(f => !f.shortcut) && (
          <p className="text-xs leading-4 text-muted-foreground">{t("folder.setShortcutHint")}</p>
        )}

        {/* Quick actions */}
        <div className="flex flex-row gap-2 border-t border-border pt-4">
          {/* Text only, as in the design system: with icons "Belum disortir" overflows the 240 px panel. */}
          <Button size="small" className="min-w-0 flex-1" disabled={!canUndo} onClick={onUndo}>
            {t("common.undo")}
          </Button>
          <Button size="small" className="min-w-0 flex-1" onClick={onJumpUnsorted}>
            {t("folder.jumpUnsorted")}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={m.removing !== null}
        danger
        title={t("folder.deleteTitle", { name: m.removing?.name ?? "" })}
        confirmLabel={t("folder.deleteConfirm")}
        cancelLabel={t("folder.deleteKeep")}
        onCancel={() => m.setRemoving(null)}
        onConfirm={() => {
          if (m.removing) void onRemove(m.removing.id)
          m.setRemoving(null)
        }}
      >
        {t("folder.deleteBody")}
      </ConfirmDialog>
    </PanelSection>
  )
}
