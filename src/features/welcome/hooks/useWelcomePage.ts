import { useEffect, useRef } from "react"
import { useNavigate } from "react-router"

import { FROM_WELCOME } from "@/shared/lib/route-state"
import type { FileSystemHook } from "@/shared/types/file-system.types"

/**
 * The view model of `WelcomePage`. A project that opens here moves to its own URL (`/project/<id>`, a new
 * history entry, so a refresh reopens it) and tells that page the start screen handed over. A project that is
 * already open when the page mounts is a project left by Back: it is closed, as leaving its page ends it.
 * @param fs - The session (one for the app's session routes).
 */
export const useWelcomePage = ({ photos, projectId, closeProject }: FileSystemHook) => {
  const navigate = useNavigate()
  const openedBefore = useRef(photos.length > 0)
  const hasProject = photos.length > 0
  useEffect(() => {
    if (!hasProject) {
      openedBefore.current = false
    } else if (openedBefore.current) {
      closeProject()
    } else if (projectId) {
      void navigate(`/project/${projectId}`, { state: FROM_WELCOME })
    }
  }, [hasProject, projectId, closeProject, navigate])
}
