import { useCallback, useEffect, useState } from "react"

import { addStatus } from "@/shared/stores/status.store"
import { t } from "i18next"

import {
  listRecentProjects,
  removeRecentProject,
  renameRecentProject,
  type RecentProject
} from "../services/recent-projects.service"

/**
 * The recent-projects list for the start screen, plus renaming and removing an entry.
 * @returns The projects (newest first), `rename(id, name)` and `remove(id)`.
 */
export const useRecentProjects = () => {
  const [projects, setProjects] = useState<RecentProject[]>([])

  useEffect(() => {
    let cancelled = false
    void listRecentProjects().then(list => !cancelled && setProjects(list))
    return () => {
      cancelled = true
    }
  }, [])

  /** Forgets a project. Only the list entry goes; the folder and its files are untouched. */
  const remove = useCallback(async (id: string) => {
    try {
      await removeRecentProject(id)
      setProjects(list => list.filter(p => p.id !== id))
      addStatus({ type: "success", message: t("toast.recentRemoved"), icon: "folder" })
    } catch (err) {
      console.warn("[RecentProjects] remove failed", err)
      addStatus({ type: "error", message: t("toast.recentRemoveFailed"), icon: "folder" })
    }
  }, [])

  /** Gives a project a display name; the folder on disk keeps its own. */
  const rename = useCallback(async (id: string, name: string) => {
    try {
      const renamed = await renameRecentProject(id, name)
      if (!renamed) return
      setProjects(list => list.map(p => (p.id === id ? renamed : p)))
      addStatus({ type: "success", message: t("toast.recentRenamed"), icon: "folder" })
    } catch (err) {
      console.warn("[RecentProjects] rename failed", err)
      addStatus({ type: "error", message: t("toast.recentRenameFailed"), icon: "folder" })
    }
  }, [])

  return { projects, rename, remove }
}
