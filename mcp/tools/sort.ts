import { z } from "zod"

import { confirm } from "../confirm.ts"
import { ToolError } from "../errors.ts"
import { usesTab, type CallExtra, type Ctx } from "./context.ts"
import { folderName, selection } from "./schemas.ts"

/** Sorting more photos than this at once needs the user's confirmation, even in Copy mode. */
export const CONFIRM_ABOVE = 20

const mode = z.enum(["copy", "cut"])

export const sortSchema = {
  ...selection,
  folder: folderName,
  mode: mode.optional().describe("Copy or cut; the app's current mode when omitted")
}
type SortArgs = { photos?: string[]; where?: Record<string, unknown>; folder: string; mode?: "copy" | "cut" }

interface Plan {
  folder: string
  mode: "copy" | "cut"
  matched: number
  already_in_folder: number
  will_sort: number
  names: string[]
}

const tabCall = async (ctx: Ctx, method: string, params: Record<string, unknown>, extra?: CallExtra) => {
  if (!ctx.bridge.tab)
    throw new ToolError("NO_TAB", "Open NATA, open the project, and turn on Settings > Claude Code")
  if (!usesTab(ctx)) throw new ToolError("NO_PROJECT", "NATA is connected but no project is open there")
  return ctx.bridge.call(method, params, extra?.progress)
}

const check = (a: SortArgs) => {
  if (!!a.photos === !!a.where) throw new ToolError("INVALID", "Give either photos or where, not both")
}

const planOf = async (ctx: Ctx, a: SortArgs): Promise<Plan> => {
  check(a)
  return (await tabCall(ctx, "plan_sort", a)) as Plan
}

export const needsConfirmation = (plan: Pick<Plan, "mode" | "will_sort">) =>
  plan.mode === "cut" || plan.will_sort > CONFIRM_ABOVE

export const planSort = async (ctx: Ctx, a: SortArgs) => {
  const { names, ...plan } = await planOf(ctx, a)
  return { ...plan, needs_confirmation: needsConfirmation(plan), sample: names.slice(0, 10) }
}

const verb = (m: Plan["mode"]) => (m === "cut" ? "Move" : "Copy")
const plural = (n: number) => `${n} photo${n === 1 ? "" : "s"}`

export const sortPhotos = async (ctx: Ctx, a: SortArgs, extra: CallExtra) => {
  const plan = await planOf(ctx, a)
  if (plan.will_sort === 0) return { sorted: 0, ...(({ names: _n, ...rest }) => rest)(plan) }
  if (needsConfirmation(plan))
    await confirm(ctx.elicitor, `${verb(plan.mode)} ${plural(plan.will_sort)} to ${plan.folder}?`)
  // The names the user confirmed are the names that are sorted, not a filter evaluated again.
  return tabCall(ctx, "sort_photos", { photos: plan.names, folder: plan.folder, mode: plan.mode }, extra)
}

export const setMoveModeSchema = { mode }
export const setMoveMode = async (ctx: Ctx, a: { mode: "copy" | "cut" }) => {
  if (a.mode === "cut")
    await confirm(ctx.elicitor, "Switch NATA to Cut mode? Photos sorted afterwards are moved, not copied.")
  return tabCall(ctx, "set_move_mode", a)
}

export const createFolderSchema = { name: folderName }
export const createFolder = (ctx: Ctx, a: { name: string }) => tabCall(ctx, "create_folder", a)

export const deleteFolderSchema = { name: folderName }
export const deleteFolder = async (ctx: Ctx, a: { name: string }) => {
  const plan = (await tabCall(ctx, "delete_folder", { ...a, dry_run: true })) as { name: string; photos: number }
  await confirm(
    ctx.elicitor,
    `Delete the folder ${plan.name}? It holds ${plural(plan.photos)} sorted by NATA: copies are deleted, moved photos go back to the project folder. Other files in it stay.`
  )
  return tabCall(ctx, "delete_folder", a)
}

export const undo = (ctx: Ctx) => tabCall(ctx, "undo", {})
