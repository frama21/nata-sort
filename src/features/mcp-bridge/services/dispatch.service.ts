// What the AI agent can ask the open tab to do (design-system/foundations/Mcp.mdx, "Tool"). Every call runs the
// same actions as the UI, so the screen changes, undo applies and files are written under the folder permission
// the user already gave. Parameters come from outside the process: they are checked again in the helpers.
import { isLabelColor, type Marks } from "@/core/catalog"
import { validateFolderName } from "@/core/folders"
import { type MoveMode } from "@/core/project"
import { matchesFilter } from "@/core/session"
import { validationText } from "@/shared/lib/validation-text"

import {
  asInt,
  asString,
  bad,
  busyReason,
  filterOf,
  findFolder,
  folderNameOf,
  marksOf,
  McpFailure,
  oneOf,
  page,
  planSort,
  requireIdle,
  requireProject,
  select
} from "../helpers"
import { FLAGS } from "../constants"
import type { Handler, McpHost, Params, Progress } from "../types"

const handlers: Record<string, Handler> = {
  get_status: host => {
    requireProject(host)
    const sorted = host.photos.filter(p => host.sortedPhotos[p.key]).length
    return {
      project: host.projectName,
      photos: host.photos.length,
      sorted,
      unsorted: host.photos.length - sorted,
      folders: host.folders.length,
      move_mode: host.moveMode,
      can_undo: host.canUndo,
      marks_writable: host.catalogWritable,
      busy: busyReason(host)
    }
  },

  list_folders: (host, p) => {
    requireProject(host)
    const { limit, offset } = page(p)
    const count = new Map<string, number>()
    for (const id of Object.values(host.sortedPhotos)) count.set(id, (count.get(id) ?? 0) + 1)
    return {
      source: "tab",
      total: host.folders.length,
      offset,
      folders: host.folders.slice(offset, offset + limit).map(f => ({
        name: f.name,
        photos: count.get(f.id) ?? 0,
        ...(f.shortcut ? { shortcut: f.shortcut } : {})
      }))
    }
  },

  list_photos: (host, p) => {
    requireProject(host)
    const { limit, offset } = page(p)
    const folder = p.folder === undefined ? null : asString(p.folder, "folder", 200).toLowerCase()
    const f = filterOf(p)
    const hits = host.photos.filter(
      ph =>
        matchesFilter(f, marksOf(host, ph), host.sortedPhotos[ph.key]) &&
        (folder === null || folderNameOf(host, ph)?.toLowerCase() === folder)
    )
    return {
      source: "tab",
      total: hits.length,
      offset,
      photos: hits.slice(offset, offset + limit).map(ph => {
        const m = marksOf(host, ph)
        const folderName = folderNameOf(host, ph)
        return {
          name: ph.key,
          ...(folderName ? { folder: folderName } : {}),
          ...(m.rating ? { rating: m.rating } : {}),
          ...(m.colorLabel ? { label: m.colorLabel } : {}),
          ...(m.flag ? { flag: m.flag } : {})
        }
      })
    }
  },

  set_marks: async (host, p) => {
    requireIdle(host)
    const list = select(host, { photos: p.photos })
    const patch: Partial<Marks> = {}
    if (p.rating !== undefined) patch.rating = asInt(p.rating, "rating", 0, 5) as Marks["rating"]
    if (p.label !== undefined) {
      if (p.label !== "none" && !isLabelColor(p.label))
        throw bad(
          'label must be red, yellow, green, blue, purple, "none", or a lowercase hex colour such as "#rrggbb"'
        )
      patch.colorLabel = p.label === "none" ? null : p.label
    }
    if (p.flag !== undefined) {
      const f = oneOf(p.flag, "flag", FLAGS)
      patch.flag = f === "none" ? null : f
    }
    if (Object.keys(patch).length === 0) throw bad("Give at least one of rating, label or flag")
    if (!host.catalogWritable)
      throw new McpFailure("FAILED", "The shared catalog is read-only or damaged: marks cannot be changed")
    const result = await host.setMarksOf(
      list.map(ph => ph.key),
      patch
    )
    if (result !== "written") throw new McpFailure("FAILED", `The marks were not saved (${result})`)
    return { source: "tab", updated: list.length }
  },

  plan_sort: (host, p) => {
    requireProject(host)
    const { folder, ...plan } = planSort(host, p)
    return { ...plan, folder: folder.name }
  },

  sort_photos: async (host, p, progress) => {
    requireIdle(host)
    const { folder, mode, names: todo, ...plan } = planSort(host, p)
    if (todo.length === 0) return { sorted: 0, failed: 0, folder: folder.name, mode, ...plan }
    const result = await host.sortPhotosTo(todo, folder.id, mode, (done, total) =>
      progress(total === 0 ? 1 : done / total, `${done} of ${total}`)
    )
    if (result.ok === 0) throw new McpFailure("FAILED", "No photo could be sorted: see NATA for the reason")
    return { sorted: result.ok, failed: result.failed, folder: folder.name, mode }
  },

  set_move_mode: async (host, p) => {
    requireIdle(host)
    const mode = oneOf<MoveMode>(p.mode, "mode", ["copy", "cut"])
    await host.setMoveMode(mode)
    return { move_mode: mode }
  },

  create_folder: async (host, p) => {
    requireIdle(host)
    const checked = validateFolderName(asString(p.name, "name", 200))
    if (!checked.ok) throw bad(validationText(checked))
    if (host.folders.some(f => f.name.toLowerCase() === checked.name.toLowerCase()))
      throw bad(`A sort folder named "${checked.name}" already exists`)
    if (!(await host.addFolder(checked.name)))
      throw new McpFailure("FAILED", "NATA could not create the folder: see NATA for the reason")
    return { created: checked.name }
  },

  delete_folder: async (host, p) => {
    requireIdle(host)
    const folder = findFolder(host, asString(p.name, "name", 200))
    const photos = Object.values(host.sortedPhotos).filter(id => id === folder.id).length
    if (p.dry_run === true) return { name: folder.name, photos }
    if (!(await host.removeFolder(folder.id)))
      throw new McpFailure("FAILED", "NATA could not delete the folder: see NATA for the reason")
    return { deleted: folder.name }
  },

  undo: async host => {
    requireIdle(host)
    if (!host.canUndo) throw new McpFailure("NOT_FOUND", "Nothing to undo")
    if (!(await host.undoLastOperation()))
      throw new McpFailure("FAILED", "The undo did not complete: see NATA for the reason")
    return { undone: true }
  }
}

/**
 * Runs one call from the AI agent against the sorter.
 * @param host The sorter's state and actions as they are now.
 * @param method The tool name without prefix.
 * @param params The tool parameters (untrusted).
 * @param progress Reports 0..1 for a long call.
 * @returns What to send back as `data`.
 */
export const runCall = async (
  host: McpHost,
  method: string,
  params: Params,
  progress: Progress
): Promise<unknown> => {
  const handler = Object.hasOwn(handlers, method) ? handlers[method] : undefined
  if (!handler) throw bad(`Unknown method "${method}"`)
  return handler(host, params, progress)
}
