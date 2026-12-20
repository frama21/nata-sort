// MULTI-SELECT: the selected photos, with an anchor for a range (shift-click).
import { selectVisible } from "../helpers/index.ts"
import type { SessionContext } from "../types/index.ts"

/**
 * Makes the selection service of a session.
 * @param ctx - What the services of the session share.
 * @returns The selection actions.
 */
export const createSelectionService = (ctx: SessionContext) => {
  const { get, set, rt } = ctx

  const toggleSelect = (photoIndex: number) => {
    const photo = get().photos[photoIndex]
    if (!photo) return
    rt.selectionAnchor = photoIndex
    set(s => {
      const next = new Set(s.selectedKeys)
      if (next.has(photo.key)) next.delete(photo.key)
      else next.add(photo.key)
      return { selectedKeys: next }
    })
  }

  const selectOnly = (photoIndex: number) => {
    const photo = get().photos[photoIndex]
    if (!photo) return
    rt.selectionAnchor = photoIndex
    set(s => ({
      selectedKeys: s.selectedKeys.size === 1 && s.selectedKeys.has(photo.key) ? new Set() : new Set([photo.key])
    }))
  }

  const selectRangeTo = (photoIndex: number) => {
    const state = get()
    const { photos } = state
    const anchor = rt.selectionAnchor ?? photoIndex
    const lo = Math.min(anchor, photoIndex)
    const hi = Math.max(anchor, photoIndex)
    const target = photos[photoIndex]
    const visibleSet = new Set(selectVisible(state))
    set(s => {
      // Toggle: if the clicked photo is already selected, deselect the whole
      // range; otherwise select it. Repeating shift-click flips it back.
      const shouldSelect = target ? !s.selectedKeys.has(target.key) : true
      const next = new Set(s.selectedKeys)
      for (let i = lo; i <= hi; i++) {
        const p = photos[i]
        if (!p || !visibleSet.has(i)) continue
        if (shouldSelect) next.add(p.key)
        else next.delete(p.key)
      }
      return { selectedKeys: next }
    })
    rt.selectionAnchor = photoIndex
  }

  const clearSelection = () => {
    set({ selectedKeys: new Set() })
    rt.selectionAnchor = null
  }

  // Toggle: select every photo, or clear if they are all already selected.
  const toggleSelectAll = () => {
    const state = get()
    const visible = selectVisible(state)
    set(s => ({
      selectedKeys:
        s.selectedKeys.size >= visible.length ? new Set() : new Set(visible.map(i => state.photos[i].key))
    }))
    rt.selectionAnchor = null
  }

  return { toggleSelect, selectOnly, selectRangeTo, clearSelection, toggleSelectAll }
}
