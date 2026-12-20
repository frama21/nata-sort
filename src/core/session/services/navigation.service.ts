// NAVIGATION: which way the user is stepping, a counter that makes work for an older photo stale, and the moves.
import type { NavigationDirection } from "../../project/index.ts"
import { NO_PINNED, NO_TRACK } from "../constants/index.ts"
import { selectVisible, stepVisible, trackNav } from "../helpers/index.ts"
import type { SessionContext } from "../types/index.ts"

/**
 * Makes the navigation service of a session. It registers the watcher that counts the moves, so it is made before the
 * watchers that read the count (they then see the new epoch in the same flush).
 * @param ctx - What the services of the session share.
 * @returns The moves between photos.
 */
export const createNavigationService = (ctx: SessionContext) => {
  const { get, set, watch } = ctx

  let track = NO_TRACK
  let trackedIndex = get().currentIndex
  watch(
    s => [s.currentIndex],
    s => {
      const visible = selectVisible(s)
      track = trackNav(track, visible.indexOf(trackedIndex), visible.indexOf(s.currentIndex), Date.now())
      trackedIndex = s.currentIndex
      set(cur => ({ navEpoch: cur.navEpoch + 1, navDirection: track.direction }))
    }
  )

  // Moving on lets a photo that left the filter go (at the end there is nowhere to go, so it stays).
  const navigatePhoto = (direction: NavigationDirection) => {
    const s = get()
    const to = stepVisible(selectVisible(s), s.currentIndex, direction === "next" ? 1 : -1)
    if (to === null) return
    set({ currentIndex: to, pinned: NO_PINNED })
  }

  const goToIndex = (index: number) =>
    set(s => ({ currentIndex: Math.max(0, Math.min(index, s.photos.length - 1)), pinned: NO_PINNED }))

  const jumpToNextUnsorted = () => {
    const s = get()
    const visible = selectVisible(s)
    // Only photos in view, going round from the current one.
    const n = visible.length
    if (n === 0) return
    const start = visible.findIndex(i => i > s.currentIndex)
    for (let offset = 0; offset < n; offset++) {
      const i = visible[((start === -1 ? 0 : start) + offset) % n]
      const p = s.photos[i]
      if (p && !s.sortedPhotos[p.key]) {
        set({ currentIndex: i, pinned: NO_PINNED })
        return
      }
    }
  }

  return { navigatePhoto, goToIndex, jumpToNextUnsorted }
}
