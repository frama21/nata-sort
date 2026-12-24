import { RAW_KEPT_AROUND } from "../constants/index.ts"
import { needsThumbnail } from "../../media/index.ts"
import type { PhotoFile } from "../../project/index.ts"
import type { SessionState } from "../types/index.ts"
import { selectVisible } from "./selectors.helpers.ts"
import { navWindow } from "./window.helpers.ts"

/**
 * The photos whose RAW previews are worth keeping: the preparation window and the ones around the photo in view.
 * @param s - The state.
 * @returns Their keys (an `undefined` may be among them for an index outside `photos`).
 */
export const keptRawKeys = (s: SessionState): Set<string> => {
  const visible = selectVisible(s)
  const keys = new Set(navWindow(visible, s.currentIndex, s.navDirection).map(i => s.photos[i]?.key))
  const at = visible.indexOf(s.currentIndex)
  if (at >= 0)
    for (let k = Math.max(0, at - RAW_KEPT_AROUND); k <= Math.min(visible.length - 1, at + RAW_KEPT_AROUND); k++)
      keys.add(s.photos[visible[k]]?.key)
  return keys
}

/**
 * The photo or video whose thumbnail to make next: the first one on screen, else the one nearest to the current photo.
 * @param photos - All the photos of the session.
 * @param currentIndex - The index of the photo in view.
 * @param inView - Keys of the photos the gallery shows.
 * @param taken - Whether a photo's thumbnail is done or being decoded.
 * @returns The photo, or undefined when none is left.
 */
export const nextRawThumb = (
  photos: readonly PhotoFile[],
  currentIndex: number,
  inView: ReadonlySet<string>,
  taken: (photo: PhotoFile) => boolean
): PhotoFile | undefined => {
  let best: PhotoFile | undefined
  let bestRank = Infinity
  // ponytail: a pass over all photos per pick (a decode costs far more); keep a sorted queue if folders reach 100k.
  photos.forEach((photo, i) => {
    if (!needsThumbnail(photo.format) || taken(photo)) return
    // Photos on screen rank below every distance, in list order.
    const rank = inView.has(photo.key) ? i - photos.length : Math.abs(i - currentIndex)
    if (rank < bestRank) {
      best = photo
      bestRank = rank
    }
  })
  return best
}
