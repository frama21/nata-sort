import { useState, useEffect } from "react"
import { useTranslation } from "react-i18next"
import { Plus, Trash2, FolderOpen, Scissors, Copy, Keyboard, Palette } from "lucide-react"

import { PanelSection } from "@/shared/components/ui/panel-section"
import { ConfirmDialog } from "@/shared/components/ui/confirm-dialog"
import { Input } from "@/shared/components/ui/input"
import { SegmentedControl } from "@/shared/components/ui/segmented-control"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import { DropdownMenu } from "@/shared/components/ui/dropdown-menu"
import { Kbd } from "@/shared/components/ui/kbd"
import { WithTooltip } from "@/shared/components/ui/tooltip"
import { cn } from "@/shared/lib/utils"
import { FolderDot } from "./FolderDot"
import { addStatus } from "@/shared/stores/status.store"

import { FolderColorPopover } from "./FolderColorPopover"
import { catalogAction } from "../utils/catalog-marks.utils"
import { validationText } from "../utils/validation-text"
import { type MoveMode, type SortFolder, validateFolderName } from "@/core/project"

interface FolderManagerProps {
  folders: SortFolder[]
  moveMode: MoveMode
  /** Resolves to true when the folder was created. */
  onAdd: (name: string) => Promise<boolean>
  onRemove: (folderId: string) => Promise<unknown>
  onSetShortcut: (folderId: string, rawKey: string | null) => Promise<void>
  onSetColor: (folderId: string, color: string) => Promise<void>
  /** How many photos each folder holds (by folder id). */
  counts: Record<string, number>
  onAssign: (photoIndex: number, folderId: string) => Promise<void>
  onMoveModeChange: (mode: MoveMode) => void
  currentIndex: number
  canUndo: boolean
  onUndo: () => void
  onJumpUnsorted: () => void
}

// Lone modifier presses are ignored while recording a shortcut.
const MODIFIER_KEYS = new Set(["Shift", "Control", "Alt", "Meta"])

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
  const [newFolderName, setNewFolderName] = useState("")
  // Folder id currently "listening" for its next keypress, or null.
  const [recordingId, setRecordingId] = useState<string | null>(null)
  const totalFolder = folders.length
  // Why the typed name was rejected; shown under the field until the name changes.
  const [nameError, setNameError] = useState<string | null>(null)
  // Folder waiting for the user to confirm its deletion (removing deletes it, and its files, from disk).
  const [removing, setRemoving] = useState<SortFolder | null>(null)
  // Folder whose colour popover is open (it hangs from that row's menu button).
  const [colouringId, setColouringId] = useState<string | null>(null)

  // While recording, capture the next keypress (in the capture phase, so the
  // app's global sort/navigate handlers never see it), validate + apply it, and
  // stop recording. Escape cancels.
  useEffect(() => {
    if (!recordingId) return
    const onKey = (e: KeyboardEvent) => {
      // Wait for a real key, not a lone modifier press.
      if (MODIFIER_KEYS.has(e.key)) return
      e.preventDefault()
      e.stopPropagation()
      if (e.key === "Escape") {
        setRecordingId(null)
        return
      }
      // Reject combination keys (Ctrl/Alt/⌘ + key, e.g. Ctrl+P) — Shift is fine
      // since it just produces a different character.
      if (e.ctrlKey || e.altKey || e.metaKey) {
        addStatus({ type: "error", message: t("shortcut.noCombo"), icon: "folder" })
        setRecordingId(null)
        return
      }
      // Shift + a digit is a catalog shortcut (rating, label), whatever symbol the layout gives it.
      if (e.shiftKey && catalogAction(e)) {
        addStatus({
          type: "error",
          message: t("shortcut.reservedUsed", { action: t("reserved.catalog") }),
          icon: "folder"
        })
        setRecordingId(null)
        return
      }
      void onSetShortcut(recordingId, e.key)
      setRecordingId(null)
    }
    window.addEventListener("keydown", onKey, { capture: true })
    return () => window.removeEventListener("keydown", onKey, { capture: true })
  }, [recordingId, onSetShortcut, t])

  const handleAdd = async () => {
    const name = newFolderName.trim()
    if (!name) return
    const validation = validateFolderName(name)
    if (!validation.ok) return setNameError(validationText(validation))
    if (folders.some(f => f.name.toLowerCase() === validation.name.toLowerCase())) {
      return setNameError(t("toast.folderExists", { name: validation.name }))
    }
    // Keep what was typed if the folder could not be created, so it can be fixed and retried.
    if (await onAdd(name)) setNewFolderName("")
  }

  return (
    <PanelSection icon={<FolderOpen />} title={t("folder.title")} trailing={<Badge>{totalFolder}</Badge>}>
      <div className="space-y-5">
        {/* Move mode */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">{t("folder.moveMode")}</p>
          <SegmentedControl
            label={t("folder.moveMode")}
            value={moveMode}
            onValueChange={v => onMoveModeChange(v === "cut" ? "cut" : "copy")}
            className="flex w-full"
            itemClassName="min-w-0 flex-1 py-1.5"
            options={[
              {
                value: "copy",
                label: (
                  <>
                    <Copy className="size-3.5" />
                    {t("folder.copy")}
                  </>
                )
              },
              {
                value: "cut",
                label: (
                  <>
                    <Scissors className="size-3.5" />
                    {t("folder.cut")}
                  </>
                )
              }
            ]}
          />
          <p className="rounded-md bg-surface-hover px-3 py-2.5 text-xs leading-5 text-muted-foreground">
            {moveMode === "cut" ? t("folder.cutHintPre") : t("folder.copyHintPre")}
            <strong className="font-semibold text-foreground">
              {moveMode === "cut" ? t("folder.cutHintStrong") : t("folder.copyHintStrong")}
            </strong>
            {moveMode === "cut" ? t("folder.cutHintPost") : t("folder.copyHintPost")}
          </p>
        </div>

        {/* Add folder: the field has its label, folder marker and error; the button is its neighbour (it is an
            action, so it is not an icon inside the box) and lines up with the box, below the label. */}
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <Input
              id="new-folder-name"
              label={t("folder.add")}
              placeholder={t("folder.namePlaceholder")}
              prependInnerIcon={<FolderOpen />}
              value={newFolderName}
              error={nameError ?? undefined}
              onChange={e => {
                setNewFolderName(e.target.value)
                setNameError(null)
              }}
              onKeyDown={e => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  // Enter that confirms an IME candidate (CJK input) is not a submit; 229 covers Safari.
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return
                  handleAdd()
                }
              }}
            />
          </div>
          <Button
            icon
            className="mt-6"
            label={t("folder.addAria")}
            disabled={!newFolderName.trim()}
            onClick={handleAdd}
          >
            <Plus />
          </Button>
        </div>

        {/* Folder list */}
        {folders.length === 0 ? (
          // Plain text on purpose: a dashed box with an icon reads as a drop zone for uploading.
          <p className="px-1 py-2 text-center text-xs leading-5 text-muted-foreground">{t("folder.empty")}</p>
        ) : (
          <ul className="-mx-2 flex flex-col" aria-label={t("folder.listAria")}>
            {folders.map(folder => (
              <li
                key={folder.id}
                className="group flex h-10 animate-rise items-center rounded-md transition-colors duration-(--dur-fast) hover:bg-surface-hover"
              >
                {/* The row sorts the photo being viewed into this folder; nothing else in it is a button except the menu. */}
                <button
                  type="button"
                  onClick={() => onAssign(currentIndex, folder.id)}
                  aria-label={t("folder.sortToAria", { name: folder.name })}
                  className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-md pl-2 text-left outline-none focus-ring-inset"
                >
                  <FolderDot color={folder.color} className="size-3.5 rounded-[3px]" />
                  <span className="min-w-0 flex-1 truncate text-sm">{folder.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{counts[folder.id] ?? 0}</span>
                </button>
                {/* The shortcut badge records a new key when clicked (a sibling of the row button, so no button sits in a button). */}
                <WithTooltip label={folder.shortcut ? t("folder.editShortcutTitle") : t("folder.setShortcutHint")}>
                  <button
                    type="button"
                    onClick={() => setRecordingId(id => (id === folder.id ? null : folder.id))}
                    aria-label={t("folder.editShortcutAria", { name: folder.name })}
                    className="mx-1 flex h-full shrink-0 cursor-pointer items-center rounded-md px-1 text-xs outline-none focus-ring-inset"
                  >
                    {recordingId === folder.id ? (
                      <span className="font-medium">{t("folder.recordingShort")}</span>
                    ) : (
                      <Kbd
                        className={cn(
                          !folder.shortcut && "border border-dashed border-border-strong bg-transparent"
                        )}
                      >
                        {folder.shortcut ? folder.shortcut.toUpperCase() : "•"}
                      </Kbd>
                    )}
                  </button>
                </WithTooltip>
                <FolderColorPopover
                  open={colouringId === folder.id}
                  onOpenChange={open => setColouringId(open ? folder.id : null)}
                  current={folder.color}
                  onPick={color => {
                    void onSetColor(folder.id, color)
                    setColouringId(null)
                  }}
                >
                  <DropdownMenu
                    label={t("folder.actionsAria", { name: folder.name })}
                    items={[
                      {
                        label: t("folder.changeShortcut"),
                        icon: <Keyboard />,
                        onSelect: () => setRecordingId(id => (id === folder.id ? null : folder.id))
                      },
                      {
                        label: t("folder.changeColor"),
                        icon: <Palette />,
                        onSelect: () => setColouringId(folder.id)
                      },
                      {
                        label: t("folder.delete"),
                        icon: <Trash2 />,
                        destructive: true,
                        onSelect: () => setRemoving(folder)
                      }
                    ]}
                  />
                </FolderColorPopover>
              </li>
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
        open={removing !== null}
        danger
        title={t("folder.deleteTitle", { name: removing?.name ?? "" })}
        confirmLabel={t("folder.deleteConfirm")}
        cancelLabel={t("folder.deleteKeep")}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) void onRemove(removing.id)
          setRemoving(null)
        }}
      >
        {t("folder.deleteBody")}
      </ConfirmDialog>
    </PanelSection>
  )
}
