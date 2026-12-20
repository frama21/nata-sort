// Which photos, folders and state a call means, and why a call that changes things may have to wait.
import { type Marks, NO_MARKS } from "@/core/catalog"
import { type MoveMode, type PhotoFile } from "@/core/project"
import { FILTER_LABELS, matchesFilter, type CatalogFilter } from "@/core/session"
import { isModalOpen } from "@/shared/lib/modal"

import { FLAGS } from "../constants"
import type { McpHost, Params } from "../types"
import { bad, McpFailure } from "./mcp-failure.helpers"
import { asInt, asString, names, oneOf } from "./params.helpers"

export const marksOf = (host: McpHost, p: PhotoFile): Marks => host.catalogMarks.get(p.key) ?? NO_MARKS

export const folderNameOf = (host: McpHost, p: PhotoFile) =>
  host.folders.find(f => f.id === host.sortedPhotos[p.key])?.name

export const findFolder = (host: McpHost, name: string) => {
  const folder = host.folders.find(f => f.name.toLowerCase() === name.toLowerCase())
  if (!folder) throw new McpFailure("NOT_FOUND", `No sort folder named "${name}"`)
  return folder
}

export const filterOf = (where: Params): CatalogFilter => ({
  rating:
    where.min_rating === undefined ? 0 : (asInt(where.min_rating, "min_rating", 0, 5) as CatalogFilter["rating"]),
  labels: where.label === undefined ? [] : [oneOf(where.label, "label", FILTER_LABELS)],
  flag: where.flag === undefined ? "all" : oneOf(where.flag, "flag", FLAGS),
  unsorted: where.unsorted === true,
  folders: []
})

// The first five missing names, quoted, and how many more there are.
const listMissing = (missing: string[]) => {
  const shown = missing
    .slice(0, 5)
    .map(n => `"${n}"`)
    .join(", ")
  return missing.length > 5 ? `${shown} and ${missing.length - 5} more` : shown
}

// The photos a call means: the listed names (all must exist) or those that match `where`.
export const select = (host: McpHost, p: Params): PhotoFile[] => {
  if ((p.photos === undefined) === (p.where === undefined)) throw bad("Give either photos or where, not both")
  if (p.photos !== undefined) {
    const byName = new Map(host.photos.map(ph => [ph.key, ph]))
    const list = names(p.photos)
    const missing = list.filter(n => !byName.has(n))
    if (missing.length > 0) throw new McpFailure("NOT_FOUND", `No photo named ${listMissing(missing)}`)
    return [...new Set(list)].map(n => byName.get(n)!)
  }
  if (typeof p.where !== "object" || p.where === null || Array.isArray(p.where))
    throw bad("where must be an object")
  const w = p.where as Params
  const f = {
    ...filterOf(w),
    folders: w.folder === undefined ? [] : [findFolder(host, asString(w.folder, "folder", 200)).id]
  }
  return host.photos.filter(ph => matchesFilter(f, marksOf(host, ph), host.sortedPhotos[ph.key]))
}

export const requireProject = (host: McpHost) => {
  if (!host.projectName) throw new McpFailure("NO_PROJECT", "No project is open in NATA")
}

// Why NATA cannot take an action that changes things right now, or null.
export const busyReason = (host: McpHost): string | null => {
  if (host.isLoading) return "NATA is loading the project"
  if (host.sortingKeys.size > 0) return "NATA is still sorting"
  if (host.collectionPlan || host.catalogAmbiguities.length > 0 || isModalOpen())
    return "A dialog is open in NATA: close it first"
  return null
}

export const requireIdle = (host: McpHost) => {
  requireProject(host)
  const reason = busyReason(host)
  if (reason) throw new McpFailure("BUSY", reason)
}

// What sorting these photos into a folder would do: names already in the folder are left out.
export const planSort = (host: McpHost, p: Params) => {
  const folder = findFolder(host, asString(p.folder, "folder", 200))
  const mode = p.mode === undefined ? host.moveMode : oneOf<MoveMode>(p.mode, "mode", ["copy", "cut"])
  const matched = select(host, p)
  const todo = matched.filter(ph => host.sortedPhotos[ph.key] !== folder.id)
  return {
    folder,
    mode,
    matched: matched.length,
    already_in_folder: matched.length - todo.length,
    will_sort: todo.length,
    names: todo.map(ph => ph.key)
  }
}
