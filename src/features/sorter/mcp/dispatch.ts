// What the AI agent can ask the open tab to do (design-system/foundations/Mcp.mdx, "Tool"). Every call runs the
// same actions as the UI, so the screen changes, undo applies and files are written under the folder permission
// the user already gave. Parameters come from outside the process: they are checked again here.
import type { McpErrorCode } from "../../../../design-system/lib/mcp-bridge"
import { isModalOpen } from "@/shared/lib/modal"
import type { FileSystemHook } from "@/shared/types/file-system.types"
import { type MoveMode, type PhotoFile } from "@/core/project"
import { isLabelColor, type Marks, NO_MARKS } from "@/core/catalog"
import { validateFolderName } from "@/core/folders"
import { FILTER_LABELS, matchesFilter, type CatalogFilter } from "@/core/session"
import { validationText } from "@/shared/lib/validation-text"

/** The part of the sorter the bridge may use. */
export type McpHost = Pick<
  FileSystemHook,
  | "projectName"
  | "projectId"
  | "photos"
  | "folders"
  | "sortedPhotos"
  | "catalogMarks"
  | "catalogWritable"
  | "moveMode"
  | "canUndo"
  | "isLoading"
  | "sortingKeys"
  | "collectionPlan"
  | "catalogAmbiguities"
  | "addFolder"
  | "removeFolder"
  | "setMoveMode"
  | "undoLastOperation"
  | "sortPhotosTo"
  | "setMarksOf"
>

/** A call that failed with one of the bridge's error codes. */
export class McpFailure extends Error {
  code: McpErrorCode
  constructor(code: McpErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

type Params = Record<string, unknown>
type Progress = (progress: number, message?: string) => void

const DEFAULT_LIMIT = 200
const MAX_LIMIT = 1000
/** More names than this in one call is refused. */
export const MAX_NAMES = 5000
const FLAGS = ["pick", "reject", "none"] as const

const bad = (message: string) => new McpFailure("INVALID", message)

const asString = (v: unknown, name: string, max = 255): string => {
  if (typeof v !== "string" || v.length === 0 || v.length > max)
    throw bad(`${name} must be a text of 1-${max} characters`)
  return v
}
const asInt = (v: unknown, name: string, min: number, max: number, fallback?: number): number => {
  if (v === undefined && fallback !== undefined) return fallback
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max)
    throw bad(`${name} must be a whole number from ${min} to ${max}`)
  return v
}
const oneOf = <T extends string>(v: unknown, name: string, allowed: readonly T[]): T => {
  if (typeof v !== "string" || !allowed.includes(v as T)) throw bad(`${name} must be one of ${allowed.join(", ")}`)
  return v as T
}
const names = (v: unknown): string[] => {
  if (!Array.isArray(v) || v.length === 0 || v.length > MAX_NAMES)
    throw bad(`photos must be a list of 1-${MAX_NAMES} file names`)
  return v.map(n => asString(n, "photos[]"))
}
const page = (p: Params) => ({
  limit: asInt(p.limit, "limit", 1, MAX_LIMIT, DEFAULT_LIMIT),
  offset: asInt(p.offset, "offset", 0, 1_000_000, 0)
})

const marksOf = (host: McpHost, p: PhotoFile): Marks => host.catalogMarks.get(p.key) ?? NO_MARKS
const folderNameOf = (host: McpHost, p: PhotoFile) =>
  host.folders.find(f => f.id === host.sortedPhotos[p.key])?.name

const findFolder = (host: McpHost, name: string) => {
  const folder = host.folders.find(f => f.name.toLowerCase() === name.toLowerCase())
  if (!folder) throw new McpFailure("NOT_FOUND", `No sort folder named "${name}"`)
  return folder
}

const filterOf = (where: Params): CatalogFilter => ({
  rating:
    where.min_rating === undefined ? 0 : (asInt(where.min_rating, "min_rating", 0, 5) as CatalogFilter["rating"]),
  labels: where.label === undefined ? [] : [oneOf(where.label, "label", FILTER_LABELS)],
  flag: where.flag === undefined ? "all" : oneOf(where.flag, "flag", FLAGS),
  unsorted: where.unsorted === true,
  folders: []
})

// The photos a call means: the listed names (all must exist) or those that match `where`.
const select = (host: McpHost, p: Params): PhotoFile[] => {
  if ((p.photos === undefined) === (p.where === undefined)) throw bad("Give either photos or where, not both")
  if (p.photos !== undefined) {
    const byName = new Map(host.photos.map(ph => [ph.key, ph]))
    const list = names(p.photos)
    const missing = list.filter(n => !byName.has(n))
    if (missing.length > 0)
      throw new McpFailure(
        "NOT_FOUND",
        `No photo named ${missing
          .slice(0, 5)
          .map(n => `"${n}"`)
          .join(", ")}${missing.length > 5 ? ` and ${missing.length - 5} more` : ""}`
      )
    return [...new Set(list)].map(n => byName.get(n)!)
  }
  if (typeof p.where !== "object" || p.where === null || Array.isArray(p.where))
    throw bad("where must be an object")
  const w = p.where as Params
  const f = { ...filterOf(w), folders: w.folder === undefined ? [] : [findFolder(host, String(w.folder)).id] }
  return host.photos.filter(ph => matchesFilter(f, marksOf(host, ph), host.sortedPhotos[ph.key]))
}

const requireProject = (host: McpHost) => {
  if (!host.projectName) throw new McpFailure("NO_PROJECT", "No project is open in NATA")
}

// Why NATA cannot take an action that changes things right now, or null.
export const busyReason = (host: McpHost): string | null =>
  host.isLoading
    ? "NATA is loading the project"
    : host.sortingKeys.size > 0
      ? "NATA is still sorting"
      : host.collectionPlan || host.catalogAmbiguities.length > 0 || isModalOpen()
        ? "A dialog is open in NATA: close it first"
        : null

const requireIdle = (host: McpHost) => {
  requireProject(host)
  const reason = busyReason(host)
  if (reason) throw new McpFailure("BUSY", reason)
}

// What sorting these photos into a folder would do: names already in the folder are left out.
const planSort = (host: McpHost, p: Params) => {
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

type Handler = (host: McpHost, p: Params, progress: Progress) => Promise<unknown> | unknown

const HANDLERS: Record<string, Handler> = {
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
  const handler = Object.hasOwn(HANDLERS, method) ? HANDLERS[method] : undefined
  if (!handler) throw bad(`Unknown method "${method}"`)
  return handler(host, params, progress)
}
