import { useEffect, useState } from "react"

import { activeFilterCount } from "@/core/session"
import type { CatalogFilter } from "@/core/session"
import { isInsideModal } from "@/shared/lib/modal"
import { useMediaQuery } from "@/shared/lib/useMediaQuery"
import { useViewMode } from "@/shared/stores/view-mode.store"

import type { EditorLayout } from "../types"

/**
 * The layout state of the editor: the view mode and the panel toggles (kept in a store that the top bar also
 * reads), the layout the width gives, and the sheet and zoom state of the phone layout. Puts the store back to its
 * start when the editor goes away, and keeps the top bar's filter count current.
 * @param filter - The active catalog filter.
 * @returns The layout state.
 */
export const useEditorLayout = (filter: CatalogFilter): EditorLayout => {
  // The Single/Grid switch is in the top bar on wide screens (a store both read); the buttons below
  // are the phone and tablet version of it.
  const viewMode = useViewMode(s => s.viewMode)
  const setViewMode = useViewMode(s => s.setViewMode)
  useEffect(
    () => () => {
      useViewMode.getState().setViewMode("single")
      useViewMode.getState().setDetailsOpen(false)
      useViewMode.getState().setFilterOpen(false)
      useViewMode.getState().setFilmstripOpen(true)
      useViewMode.getState().setFilterCount(0)
    },
    []
  )
  // The top bar's Filter button opens the filter menu, rendered by the editor, and shows how many filters are on.
  const filmstripOpen = useViewMode(s => s.filmstripOpen)
  const setFilmstripOpen = useViewMode(s => s.setFilmstripOpen)
  const filterOpen = useViewMode(s => s.filterOpen)
  const setFilterOpen = useViewMode(s => s.setFilterOpen)
  const filterCount = activeFilterCount(filter)
  useEffect(() => useViewMode.getState().setFilterCount(filterCount), [filterCount])
  // Phones: the details sheet opens from the top bar (design-system TopBar, Info on a phone).
  const detailsOpen = useViewMode(s => s.detailsOpen)
  const setDetailsOpen = useViewMode(s => s.setDetailsOpen)
  // The layout follows the width (design-system/components/AppShell), not the pointer: from 1080 px a left
  // panel, the canvas and a right panel; from 720 px the left panel and the canvas, with the right panel
  // floating in from the right when its toolbar button is pressed; below 720 px the phone layout, where the
  // panels are sheets. Each panel renders in one place only.
  const isWide = useMediaQuery("(min-width: 1080px)")
  const isMid = useMediaQuery("(min-width: 720px)")
  // Zoomed past the fitted photo: on a phone the strip steps aside and the photo takes its room.
  const [zoomed, setZoomed] = useState(false)
  const [sheet, setSheet] = useState<"folders" | null>(null)
  // Below 1080 px the details open from the help menu: a floating right panel from 720 px, a sheet below.
  const floatingInfo = detailsOpen && isMid && !isWide
  useEffect(() => {
    if (!floatingInfo) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isInsideModal(e.target as HTMLElement | null)) setDetailsOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [floatingInfo, setDetailsOpen])

  return {
    viewMode,
    setViewMode,
    filmstripOpen,
    setFilmstripOpen,
    filterOpen,
    setFilterOpen,
    detailsOpen,
    setDetailsOpen,
    isWide,
    isMid,
    zoomed,
    setZoomed,
    sheet,
    setSheet,
    floatingInfo
  }
}
