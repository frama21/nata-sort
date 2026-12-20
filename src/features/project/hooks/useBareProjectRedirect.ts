import { useEffect } from "react"
import { useLocation } from "react-router"

import type { ProjectNavigate } from "../types"

/**
 * "/project" without an id is not a page of its own: the start screen.
 * @param urlId - The `:projectId` of the URL, if any.
 * @param navigate - The page's own move.
 */
export const useBareProjectRedirect = (urlId: string | undefined, navigate: ProjectNavigate) => {
  const { pathname } = useLocation()
  const bareProjectPath = !urlId && pathname !== "/"
  useEffect(() => {
    if (bareProjectPath) navigate("/", true)
  }, [bareProjectPath, navigate])
}
