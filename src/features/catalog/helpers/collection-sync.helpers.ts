import type { TFunction } from "i18next"

import type { MoveMode } from "@/core/project"
import type { CollectionPlan } from "@/core/collections"

/**
 * One row per folder: what another app changed in its collection and what applying it does on disk.
 * @param plan The changes.
 * @param folders The sort folders (id and name).
 * @param mode Copy or cut, for the files added to a collection.
 * @param t The translator.
 * @returns The rows, in folder order.
 */
export const rowsOf = (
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
