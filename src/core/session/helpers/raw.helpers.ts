import { RAW_KEPT_AROUND } from "../constants/index.ts"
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
