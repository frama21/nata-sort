import { useState, useEffect } from "react"
import { useTranslation } from "react-i18next"
import {
  Plus,
  Trash2,
  FolderOpen,
  Scissors,
  Copy,
  Undo2,
  SkipForward,
  Keyboard,
  Palette,
  Check
} from "lucide-react"

import { PanelSection } from "@/shared/components/ui/panel-section"
import { ConfirmDialog } from "@/shared/components/ui/confirm-dialog"
import { Input } from "@/shared/components/ui/input"
import { SegmentedControl } from "@/shared/components/ui/segmented-control"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog"
import { DropdownMenu } from "@/shared/components/ui/dropdown-menu"
import { Kbd } from "@/shared/components/ui/kbd"
import { cn } from "@/shared/lib/utils"
import { FolderDot } from "./FolderDot"
import { addStatus } from "@/shared/stores/status.store"

import { FOLDER_COLORS } from "../constants/sorter.constants"
import { validateFolderName } from "../utils/folder-name.utils"
import type { SortFolder, MoveMode } from "../types/sorter.types"

interface FolderManagerProps {
  folders: SortFolder[]
  moveMode: MoveMode
  /** Resolves to true when the folder was created. */
  onAdd: (name: string) => Promise<boolean>
  onRemove: (folderId: string) => Promise<void>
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
  // Folder whose colour is being chosen.
  const [colouring, setColouring] = useState<SortFolder | null>(null)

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
    if (!validation.ok) return setNameError(validation.reason)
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
                  className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-md pl-2 text-left outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--focus-inner),inset_0_0_0_4px_var(--focus-outer)]"
                >
                  <FolderDot color={folder.color} className="size-2.5" />
                  <span className="min-w-0 flex-1 truncate text-sm">{folder.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{counts[folder.id] ?? 0}</span>
                  {recordingId === folder.id ? (
                    <span className="text-xs font-medium">{t("folder.recordingShort")}</span>
                  ) : (
                    folder.shortcut && <Kbd>{folder.shortcut.toUpperCase()}</Kbd>
                  )}
                </button>
                <DropdownMenu
                  label={t("folder.actionsAria", { name: folder.name })}
                  items={[
                    {
                      label: t("folder.changeShortcut"),
                      icon: <Keyboard />,
                      onSelect: () => setRecordingId(id => (id === folder.id ? null : folder.id))
                    },
                    { label: t("folder.changeColor"), icon: <Palette />, onSelect: () => setColouring(folder) },
                    {
                      label: t("folder.delete"),
                      icon: <Trash2 />,
                      destructive: true,
                      onSelect: () => setRemoving(folder)
                    }
                  ]}
                />
              </li>
            ))}
          </ul>
        )}

        {/* Quick actions */}
        <div className="flex flex-row gap-2 border-t border-border pt-4">
          <Button size="small" className="min-w-0 flex-1 px-2" disabled={!canUndo} onClick={onUndo}>
            <Undo2 className="w-3.5 h-3.5" />
            {t("common.undo")}
          </Button>
          <Button size="small" className="min-w-0 flex-1 px-2" onClick={onJumpUnsorted}>
            <SkipForward className="w-3.5 h-3.5" />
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

      <Dialog open={colouring !== null} onOpenChange={open => !open && setColouring(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("folder.colorTitle", { name: colouring?.name ?? "" })}</DialogTitle>
            <DialogDescription>{t("folder.colorHint")}</DialogDescription>
          </DialogHeader>
          <div role="radiogroup" aria-label={t("folder.changeColor")} className="flex flex-wrap gap-3">
            {FOLDER_COLORS.map((color, i) => {
              const on = colouring?.color === color
              return (
                <button
                  key={color}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={t("folder.colorOption", { n: i + 1 })}
                  onClick={() => {
                    if (colouring) void onSetColor(colouring.id, color)
                    setColouring(null)
                  }}
                  className={cn(
                    "grid size-7 place-items-center rounded-full text-brand-ink outline-none pointer-coarse:size-11",
                    color,
                    on && "shadow-[0_0_0_2px_var(--surface-2),0_0_0_4px_var(--fg)]"
                  )}
                >
                  {on && <Check aria-hidden className="size-4" />}
                </button>
              )
            })}
          </div>
        </DialogContent>
      </Dialog>
    </PanelSection>
  )
}
