import { useCallback, useEffect, useState } from "react"

import { WORKSPACE_EXIT_MS } from "../constants"
import type { ProjectNavigate } from "../types"

/**
 * Closing a project first plays the workspace's exit (the mirror of opening one), then closes it and
 * leaves the project's URL. The panels are inert meanwhile, so a second click or a stray key does nothing.
 * @param closeProject - Ends the session.
 * @param navigate - The page's own move.
 * @returns Whether the exit is playing, and the request that starts it.
 */
export const useWorkspaceClose = (closeProject: () => void, navigate: ProjectNavigate) => {
  const [closing, setClosing] = useState(false)
  const requestClose = useCallback(() => setClosing(true), [])
  useEffect(() => {
    if (!closing) return
    const timer = setTimeout(() => {
      setClosing(false)
      closeProject()
      navigate("/", true)
    }, WORKSPACE_EXIT_MS)
    return () => clearTimeout(timer)
  }, [closing, closeProject, navigate])
  return { closing, requestClose }
}
