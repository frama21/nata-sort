import { useEffect, useState } from "react"

import { WELCOME_EXIT_MS } from "../constants"

/**
 * When a project opens, the start screen stays mounted for a moment and lifts away over the workspace as it
 * slides in, instead of one view snapping to the other. The workspace then starts at the top of the page.
 * @param totalPhotos - How many photos the open project has (0: nothing open).
 * @param fromWelcome - The start screen's page handed this one the project just opened: the page then mounts with the
 *   project already open, and the start screen still has to lift away.
 * @returns Whether the start screen is leaving, and a key that remounts it each time it returns.
 */
export const useWelcomeTransition = (totalPhotos: number, fromWelcome: boolean) => {
  const [wasEmpty, setWasEmpty] = useState(totalPhotos === 0)
  const [welcomeLeaving, setWelcomeLeaving] = useState(fromWelcome && totalPhotos > 0)
  // Bumped each time the start screen returns, so it remounts with a fresh recent-projects list even
  // if the project was closed while the previous copy was still leaving.
  const [welcomeKey, setWelcomeKey] = useState(0)
  if ((totalPhotos === 0) !== wasEmpty) {
    setWasEmpty(totalPhotos === 0)
    setWelcomeLeaving(totalPhotos > 0)
    if (totalPhotos === 0) setWelcomeKey(k => k + 1)
  }
  useEffect(() => {
    if (!welcomeLeaving) return
    const timer = setTimeout(() => setWelcomeLeaving(false), WELCOME_EXIT_MS)
    return () => clearTimeout(timer)
  }, [welcomeLeaving])

  // The start screen can be scrolled (a short screen); the workspace must start at the top.
  const hasProject = totalPhotos > 0
  useEffect(() => {
    if (hasProject) document.getElementById("main")?.scrollTo(0, 0)
  }, [hasProject])

  return { welcomeLeaving, welcomeKey }
}
