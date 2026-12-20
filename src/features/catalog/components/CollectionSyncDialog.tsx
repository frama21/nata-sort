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
import { planSize } from "@/core/collections"
import { rowsOf } from "../helpers"
import type { CollectionSyncDialogProps } from "../types"

/**
 * Required when another app changed the folder collections in the shared catalog (design-system ConfirmDialog,
 * "NATA: perubahan dari app lain"): the project is used only once the disk follows the catalog. Applying changes
 * the folders and reopens the project; closing (button, Escape, close) leaves without changing anything.
 * @param props The component props.
 * @param props.plan The changes, or null when there are none.
 * @param props.folders The sort folders.
 * @param props.mode Copy or cut.
 * @param props.onApply Applies the changes.
 * @param props.onClose Closes the project.
 * @returns The dialog, closed while there is nothing to apply.
 */
export const CollectionSyncDialog = ({ plan, folders, mode, onApply, onClose }: CollectionSyncDialogProps) => {
  const { t } = useTranslation()
  const count = plan ? planSize(plan) : 0
  const rows = plan ? rowsOf(plan, folders, mode, t) : []
  return (
    <Dialog open={Boolean(plan)} onOpenChange={next => !next && onClose()}>
      <DialogContent closeButton={false}>
        <DialogHeader>
          <DialogTitle>{t("collections.title")}</DialogTitle>
          <DialogDescription>{t("collections.body")}</DialogDescription>
        </DialogHeader>
        <ul className="max-h-60 overflow-y-auto overscroll-contain border-t border-border">
          {rows.map(r => (
            <li key={r.title + r.detail} className="flex flex-col gap-0.5 border-b border-border py-2">
              <span className="text-[13px] leading-[18px] font-medium [overflow-wrap:anywhere]">{r.title}</span>
              <span className="text-xs text-muted-foreground">{r.detail}</span>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant="text" onClick={onClose}>
            {t("project.close")}
          </Button>
          <Button variant="flat" color="accent" onClick={onApply}>
            {count > 0 ? t("collections.apply", { count }) : t("collections.continue")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
