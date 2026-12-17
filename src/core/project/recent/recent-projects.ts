// Recently opened project folders, kept in the app's record store (`coreConfig().recents`; IndexedDB in the
// browser) so the start screen can reopen them. Folder handles are stored as they are; they never leave the
// device and are never written to the project DB. Without a store there are simply no recent projects.
import { coreConfig } from "../../ports/config"
import type { FolderPort } from "../../ports/folder.types"

const MAX_RECENT = 30
const MAX_NAME_LENGTH = 255

export interface RecentProject {
  id: string
  /** The folder's name, or the name the user gave it in the recent list (`renamed`). */
  name: string
  /** True once the user renamed the project: its name is then kept when the folder is opened again. */
  renamed?: boolean
  photoCount: number
  /** Epoch ms of the last time the project was opened or closed. */
  updatedAt: number
  handle: FolderPort
}

// Stored data is only as trusted as the browser profile, but it is re-validated on read anyway.
const isRecentProject = (value: unknown): value is RecentProject => {
  if (typeof value !== "object" || value === null) return false
  const v = value as Partial<RecentProject>
  return (
    typeof v.id === "string" &&
    typeof v.name === "string" &&
    v.name.length > 0 &&
    v.name.length <= MAX_NAME_LENGTH &&
    (v.renamed === undefined || typeof v.renamed === "boolean") &&
    typeof v.photoCount === "number" &&
    Number.isInteger(v.photoCount) &&
    v.photoCount >= 0 &&
    typeof v.updatedAt === "number" &&
    Number.isFinite(v.updatedAt) &&
    typeof v.handle === "object" &&
    v.handle !== null &&
    v.handle.kind === "directory"
  )
}

/**
 * Recent projects, newest first. Never throws: storage can be unavailable (private
 * windows, blocked site data, no store at all), in which case the list is simply empty.
 * @returns Valid recent projects sorted by `updatedAt` descending.
 */
export const listRecentProjects = async (): Promise<RecentProject[]> => {
  const store = coreConfig().recents
  if (!store) return []
  try {
    const all: unknown[] = await store.list()
    return all.filter(isRecentProject).sort((a, b) => b.updatedAt - a.updatedAt)
  } catch (err) {
    console.warn("[RecentProjects] list failed", err)
    return []
  }
}

/**
 * One recent project by id.
 * @param id Id from `listRecentProjects`.
 * @returns The project, or undefined if it is gone or invalid.
 */
export const getRecentProject = async (id: string): Promise<RecentProject | undefined> =>
  (await listRecentProjects()).find(p => p.id === id)

/**
 * Adds a folder to the recent list, or refreshes it if the same folder is already there,
 * and drops the oldest entries beyond the cap. Never throws; recents are a convenience.
 * @param handle The opened project folder.
 * @param photoCount How many supported files it contains.
 * @returns The project's id (stable per folder: it is the id in the project URL), or undefined if storage failed.
 */
export const saveRecentProject = async (handle: FolderPort, photoCount: number): Promise<string | undefined> => {
  const store = coreConfig().recents
  if (!store) return undefined
  try {
    const existing = await listRecentProjects()
    let match: RecentProject | undefined
    for (const project of existing) {
      if (await project.handle.isSameEntry?.(handle)) {
        match = project
        break
      }
    }
    const record: RecentProject = {
      id: match?.id ?? crypto.randomUUID(),
      // A name the user gave the project stays; otherwise it follows the folder.
      name: match?.renamed ? match.name : handle.name.slice(0, MAX_NAME_LENGTH) || "—",
      ...(match?.renamed && { renamed: true }),
      photoCount,
      updatedAt: Date.now(),
      handle
    }
    const stale = existing.filter(p => p.id !== record.id).slice(MAX_RECENT - 1)
    // The new record goes in first: if this stops half way, the list only keeps one entry too many.
    await store.put(record)
    for (const old of stale) await store.delete(old.id)
    return record.id
  } catch (err) {
    console.warn("[RecentProjects] save failed", err)
    return undefined
  }
}

/**
 * Gives a recent project a display name (design-system Launcher, 2026-12-14). The folder on disk keeps its own name;
 * this one is shown in the list and the top bar and kept when the project is opened again.
 * @param id Id from `listRecentProjects`.
 * @param name The new name; trimmed and bounded.
 * @returns The renamed project, or undefined when it is gone or the name is empty.
 */
export const renameRecentProject = async (id: string, name: string): Promise<RecentProject | undefined> => {
  const trimmed = name.trim().slice(0, MAX_NAME_LENGTH)
  const project = await getRecentProject(id)
  if (!project || !trimmed) return undefined
  const renamed: RecentProject = { ...project, name: trimmed, renamed: true }
  await coreConfig().recents?.put(renamed)
  return renamed
}

/**
 * Removes a project from the recent list. Does not touch the folder or its files.
 * @param id Id from `listRecentProjects`.
 */
export const removeRecentProject = async (id: string): Promise<void> => {
  await coreConfig().recents?.delete(id)
}
