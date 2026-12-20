import { useEffect, useState } from "react"

import { getRecentProject } from "@/core/recent"
import { useProjectStore } from "@/shared/stores/project.store"

import type { ProjectResumeArgs, ResumeTarget } from "../types"

/**
 * Landing on a project URL with nothing open (a refresh, a bookmark): reopen it. A folder whose
 * permission is still granted opens at once; otherwise the browser asks only from a click, so the
 * resume screen offers one. An unknown id goes back to the start screen, and so does a project that
 * fails to open (folder gone, nothing to sort), where the start screen shows why.
 * @param args - The URL's project, the session's state and actions, and the page's own move.
 * @returns The resume prompt to show (if any), whether it is busy, and its two actions.
 */
export const useProjectResume = ({
  urlId,
  totalPhotos,
  error,
  isLoading,
  openRecentProject,
  navigate
}: ProjectResumeArgs) => {
  const [resume, setResume] = useState<ResumeTarget | null>(null)
  const [resuming, setResuming] = useState(false)
  useEffect(() => {
    if (!urlId || useProjectStore.getState().name !== null) return
    let live = true
    void (async () => {
      const recent = await getRecentProject(urlId)
      if (!live) return
      if (!recent) {
        navigate("/", true)
        return
      }
      const permission = await recent.handle
        .queryPermission?.({ mode: "readwrite" })
        .catch(() => "prompt" as const)
      if (!live) return
      if (permission === "granted") void openRecentProject(urlId)
      else setResume({ id: urlId, name: recent.name })
    })()
    return () => {
      live = false
    }
    // Only when the URL's project changes: opening and closing the session move the URL themselves.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [urlId])
  if (resume && (totalPhotos > 0 || urlId !== resume.id)) setResume(null)

  const restoreFailed = Boolean(urlId && error && totalPhotos === 0 && !isLoading && !resume)
  useEffect(() => {
    if (restoreFailed) navigate("/", true)
  }, [restoreFailed, navigate])

  const onResume = () => {
    if (!resume) return
    setResuming(true)
    // The click lets openRecentProject ask the browser for access again.
    void openRecentProject(resume.id).finally(() => setResuming(false))
  }
  const onBack = () => navigate("/", true)
  return { resume, resuming, onResume, onBack }
}
