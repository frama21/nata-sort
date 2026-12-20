import { useEffect } from "react"

import { pendingSaves } from "@/core/project"

/**
 * Closing or reloading the tab mid-write would leave the project file (or a half-copied photo)
 * inconsistent. Warn only while a write is actually in flight; saved progress needs no prompt.
 * @param sortingCount - How many writes the session has in flight.
 */
export const useUnloadWarning = (sortingCount: number) => {
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (sortingCount > 0 || pendingSaves() > 0) e.preventDefault()
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [sortingCount])
}
