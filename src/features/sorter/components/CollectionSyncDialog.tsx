import type { TFunction } from "i18next"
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
import type { MoveMode } from "../types/sorter.types"
import { planSize, type CollectionPlan } from "../utils/catalog-collections.utils"

/**
 * One row per folder: what another app changed in its collection and what applying it does on disk.
 * @param plan The changes.
 * @param folders The sort folders (id and name).
 * @param mode Copy or cut, for the files added to a collection.
 * @param t The translator.
 * @returns The rows, in folder order.
 */
const rowsOf = (
  plan: CollectionPlan,
  folders: readonly { id: string; name: string }[],
  mode: MoveMode,
  t: TFunction
) =>
  folders.flatMap(f => {
    const rows: { title: string; detail: string }[] = []
    if (plan.removed.some(r => r.folderId === f.id)) return [{ title: f.name, detail: t("collections.removed") }]
    const rename = plan.renames.find(r => r.folderId === f.id)
    if (rename)
      rows.push({
        title: `${rename.from} → ${rename.to}`,
        detail: !rename.conflict
          ? t("collections.rename")
          : rename.conflict === "exists"
            ? t("collections.renameTaken")
            : t("collections.renameInvalid", { reason: rename.conflict })
      })
    const adds = plan.adds.filter(a => a.folderId === f.id).length
    const outs = plan.removals.filter(a => a.folderId === f.id).length
    const parts = [
      adds > 0 ? t(mode === "cut" ? "collections.moveIn" : "collections.copyIn", { count: adds }) : null,
      outs > 0 ? t("collections.moveBack", { count: outs }) : null
    ].filter(Boolean)
    if (parts.length > 0)
      rows.push({ title: rename && !rename.conflict ? rename.to : f.name, detail: parts.join(", ") })
    return rows
  })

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
export const CollectionSyncDialog = ({
  plan,
  folders,
  mode,
  onApply,
  onClose
}: {
  plan: CollectionPlan | null
  folders: readonly { id: string; name: string }[]
  mode: MoveMode
  onApply: () => void
  onClose: () => void
}) => {
  const { t } = useTranslation()
  const count = plan ? planSize(plan) : 0
  const rows = plan ? rowsOf(plan, folders, mode, t) : []
  return (
    <Dialog open={Boolean(plan)} onOpenChange={next => !next && onClose()}>
      <DialogContent>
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
