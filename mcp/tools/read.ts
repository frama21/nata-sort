import { z } from "zod"

import { readProject, setMarksOnDisk, type DiskPhoto, type Marks } from "../disk.ts"
import { ToolError } from "../errors.ts"
import { auditDisk, noSource, paged, usesTab, type Ctx } from "./context.ts"
import { isHexColor } from "../../src/core/project/index.ts"
import { flagFilter, label, labelToSet, limit, offset, photoNames, projectPath } from "./schemas.ts"

const compactPhoto = (p: DiskPhoto) => ({
  name: p.name,
  ...(p.folder ? { folder: p.folder } : {}),
  ...(p.rating ? { rating: p.rating } : {}),
  ...(p.colorLabel ? { label: p.colorLabel } : {}),
  ...(p.flag ? { flag: p.flag } : {})
})

export const getStatusSchema = { project_path: projectPath }
export const getStatus = async (ctx: Ctx, a: { project_path?: string }) => {
  const tab = ctx.bridge.tab
  const bridge = {
    connected: !!tab,
    ...(ctx.bridge.listenError ? { error: ctx.bridge.listenError } : {}),
    ...(tab ? { app_version: tab.version, project: tab.project?.name ?? null } : {})
  }
  // `tab_connected` is the same key RONA and KALA report.
  if (usesTab(ctx, a.project_path))
    return { tab_connected: true, bridge, source: "tab", ...((await ctx.bridge.call("get_status", {})) as object) }
  if (a.project_path) {
    const p = await readProject(a.project_path)
    ctx.lastDisk.project = p
    const sorted = p.photos.filter(x => x.folder).length
    return {
      tab_connected: !!tab,
      bridge,
      source: "disk",
      project: p.name,
      photos: p.photos.length,
      sorted,
      unsorted: p.photos.length - sorted,
      folders: p.folders.length,
      move_mode: p.moveMode
    }
  }
  return {
    tab_connected: !!tab,
    bridge,
    hint: "Open NATA, open the project, and turn on Settings > MCP, or pass project_path"
  }
}

export const listFoldersSchema = { project_path: projectPath, limit, offset }
export const listFolders = async (ctx: Ctx, a: { project_path?: string; limit?: number; offset?: number }) => {
  if (usesTab(ctx, a.project_path)) return ctx.bridge.call("list_folders", { limit: a.limit, offset: a.offset })
  if (!a.project_path) noSource(ctx)
  const p = await readProject(a.project_path)
  ctx.lastDisk.project = p
  return {
    source: "disk",
    total: p.folders.length,
    offset: a.offset ?? 0,
    folders: paged(p.folders, a.limit, a.offset).map(f => ({ name: f.name, photos: f.photos }))
  }
}

export const listPhotosSchema = {
  project_path: projectPath,
  unsorted: z.boolean().optional().describe("Only photos not sorted into a folder yet"),
  folder: z.string().optional().describe("Only photos sorted into this folder"),
  min_rating: z.number().int().min(0).max(5).optional(),
  label: label.optional(),
  flag: flagFilter.optional(),
  limit,
  offset
}
type ListPhotosArgs = {
  project_path?: string
  unsorted?: boolean
  folder?: string
  min_rating?: number
  label?: string
  flag?: string
  limit?: number
  offset?: number
}
export const listPhotos = async (ctx: Ctx, a: ListPhotosArgs) => {
  if (usesTab(ctx, a.project_path)) {
    const { project_path: _unused, ...rest } = a
    return ctx.bridge.call("list_photos", rest)
  }
  if (!a.project_path) noSource(ctx)
  const p = await readProject(a.project_path)
  ctx.lastDisk.project = p
  const folder = a.folder?.toLowerCase()
  const hits = p.photos.filter(
    x =>
      (!a.unsorted || !x.folder) &&
      (!folder || x.folder?.toLowerCase() === folder) &&
      x.rating >= (a.min_rating ?? 0) &&
      (!a.label || (a.label === "custom" ? isHexColor(x.colorLabel) : x.colorLabel === a.label)) &&
      (!a.flag || (a.flag === "none" ? x.flag === null : x.flag === a.flag))
  )
  return {
    source: "disk",
    total: hits.length,
    offset: a.offset ?? 0,
    photos: paged(hits, a.limit, a.offset).map(compactPhoto)
  }
}

export const setMarksSchema = {
  project_path: projectPath,
  photos: photoNames,
  rating: z.number().int().min(0).max(5).optional().describe("0 clears the rating"),
  label: labelToSet
    .optional()
    .describe(
      'A preset (red, yellow, green, blue, purple), a lowercase hex such as "#rrggbb", or "none" to clear it'
    ),
  flag: flagFilter.optional().describe('"none" clears the flag')
}
type SetMarksArgs = { project_path?: string; photos: string[]; rating?: number; label?: string; flag?: string }
export const setMarks = async (ctx: Ctx, a: SetMarksArgs) => {
  if (a.rating === undefined && a.label === undefined && a.flag === undefined)
    throw new ToolError("INVALID", "Give at least one of rating, label or flag")
  if (usesTab(ctx, a.project_path)) {
    const { project_path: _unused, ...rest } = a
    return ctx.bridge.call("set_marks", rest)
  }
  if (!a.project_path) noSource(ctx)
  const patch: Partial<Marks> = {}
  if (a.rating !== undefined) patch.rating = a.rating as Marks["rating"]
  if (a.label !== undefined) patch.colorLabel = a.label === "none" ? null : (a.label as Marks["colorLabel"])
  if (a.flag !== undefined) patch.flag = a.flag === "none" ? null : (a.flag as Marks["flag"])
  const updated = await setMarksOnDisk(a.project_path, a.photos, patch)
  await auditDisk(
    a.project_path,
    "set_marks",
    { photos: a.photos.length, rating: a.rating, label: a.label, flag: a.flag },
    `${updated} photos`
  )
  return { source: "disk", updated }
}
