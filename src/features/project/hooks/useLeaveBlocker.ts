import { type RefObject } from "react"
import { useBlocker } from "react-router"

/**
 * Directory handles live only in memory, so leaving this page ends the session.
 * Progress is already saved to the folder; still, confirm (in-app) before navigating away.
 * @param totalPhotos - How many photos the open project has (0: nothing to lose).
 * @param ownMoveRef - Holds the path of the page's own last move, which is let through once.
 * @returns The router's blocker: `blocked` while the leave dialog should show.
 */
export const useLeaveBlocker = (totalPhotos: number, ownMoveRef: RefObject<string | null>) =>
  useBlocker(({ currentLocation, nextLocation }) => {
    if (nextLocation.pathname === ownMoveRef.current) {
      ownMoveRef.current = null
      return false
    }
    return totalPhotos > 0 && currentLocation.pathname !== nextLocation.pathname
  })
