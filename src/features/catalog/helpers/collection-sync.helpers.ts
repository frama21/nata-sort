import type { TFunction } from "i18next"

import type { MoveMode } from "@/core/project"
import type { CollectionPlan } from "@/core/collections"

/**
 * The line under a renamed folder: the plain rename, or why it cannot be applied.
 * @param conflict What blocks the rename, if anything.
 * @param t The translator.
 * @returns The text.
 */
const renameDetail = (conflict: string | null | undefined, t: TFunction) => {
  if (!conflict) return t("collections.rename")
  if (conflict === "exists") return t("collections.renameTaken")
  return t("collections.renameInvalid", { reason: conflict })
}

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
        detail: renameDetail(rename.conflict, t)
      })
    const adds = plan.adds.filter(a => a.folderId === f.id).length
    const outs = plan.removals.filter(a => a.folderId === f.id).length
    const addKey = mode === "cut" ? "collections.moveIn" : "collections.copyIn"
    const parts = [
      adds > 0 ? t(addKey, { count: adds }) : null,
      outs > 0 ? t("collections.moveBack", { count: outs }) : null
    ].filter(Boolean)
    if (parts.length > 0)
      rows.push({ title: rename && !rename.conflict ? rename.to : f.name, detail: parts.join(", ") })
    return rows
  })
