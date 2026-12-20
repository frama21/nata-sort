import { useCallback, useRef } from "react"
import { useNavigate } from "react-router"

import type { ProjectNavigate } from "../types"

/**
 * The page's own URL moves (to the open project's URL, and after closing it) are not "leaving": the leave
 * guard lets a move to exactly this path through. A ref, not history state, because Back to that entry
 * later must still ask; and the guard is re-registered each render, so it may miss the move entirely
 * (then the path simply stays allowed until the next own move replaces it).
 * @returns `navigate` for the page's own moves, and the ref holding the path the guard should let through.
 */
export const useOwnNavigation = () => {
  const routerNavigate = useNavigate()
  const ownMoveRef = useRef<string | null>(null)
  const navigate = useCallback<ProjectNavigate>(
    (to, replace) => {
      ownMoveRef.current = to
      void routerNavigate(to, { replace })
    },
    [routerNavigate]
  )
  return { navigate, ownMoveRef }
}
