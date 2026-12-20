import { useState } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/shared/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/shared/components/ui/dialog"
import { Input } from "@/shared/components/ui/input"

/**
 * "Rename project" from a recent project's ⋮ menu (design-system Launcher, 2026-12-14): one name field, Cancel and
 * Rename. Mount it with a `key` per project so the field starts from that project's name.
 * @param props The component props.
 * @param props.name The project's current name, or null when the dialog is closed.
 * @param props.onRename Called with the new name (Rename or Enter); not called for an empty or unchanged name.
 * @param props.onClose Called when the dialog closes (Cancel, Escape, Rename).
 * @returns The dialog.
 */
export const RenameProjectDialog = ({
  name,
  onRename,
  onClose
}: {
  name: string | null
  onRename: (name: string) => void
  onClose: () => void
}) => {
  const { t } = useTranslation()
  const [value, setValue] = useState(name ?? "")
  const next = value.trim()

  return (
    <Dialog open={name !== null} onOpenChange={open => !open && onClose()}>
      <DialogContent closeButton={false}>
        <form
          className="grid gap-4"
          onSubmit={e => {
            e.preventDefault()
            if (next && next !== name) onRename(next)
            onClose()
          }}
        >
          <DialogHeader>
            <DialogTitle>{t("welcome.recent.rename")}</DialogTitle>
            <DialogDescription>{t("welcome.recent.renameHint")}</DialogDescription>
          </DialogHeader>
          <Input
            id="rename-project-name"
            label={t("welcome.recent.renameLabel")}
            value={value}
            maxLength={255}
            autoFocus
            onFocus={e => e.currentTarget.select()}
            onChange={e => setValue(e.target.value)}
          />
          <DialogFooter>
            <Button type="button" variant="text" onClick={onClose}>
              {t("batch.cancel")}
            </Button>
            <Button type="submit" variant="flat" color="accent" disabled={!next}>
              {t("welcome.recent.renameConfirm")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
