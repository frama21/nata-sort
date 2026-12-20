import { create } from "zustand"

/** How the open project's photos are shown: one at a time, or as a grid. */
export type ViewMode = "single" | "grid"

interface ViewModeState {
  viewMode: ViewMode
  setViewMode: (mode: ViewMode) => void
  /** Phones: the photo details sheet, opened from the top bar's Info button. */
  detailsOpen: boolean
  setDetailsOpen: (open: boolean) => void
  /** Phones: whether the single view's filmstrip is shown (a handle above it hides and shows it). */
  filmstripOpen: boolean
  setFilmstripOpen: (open: boolean) => void
  /** Phones: the filter menu, opened from the top bar's Filter button (the editor renders it). */
  filterOpen: boolean
  setFilterOpen: (open: boolean) => void
  /** How many filters are on, for the top bar's Filter button (the editor keeps it current). */
  filterCount: number
  setFilterCount: (count: number) => void
}

/**
 * The Single or Grid choice. The top bar shows the switch (design-system TopBar `center`) and the editor
 * reads it, so it lives here; the editor resets it to Single when the project closes.
 */
export const useViewMode = create<ViewModeState>(set => ({
  viewMode: "single",
  setViewMode: viewMode => set({ viewMode }),
  detailsOpen: false,
  setDetailsOpen: detailsOpen => set({ detailsOpen }),
  filmstripOpen: true,
  setFilmstripOpen: filmstripOpen => set({ filmstripOpen }),
  filterOpen: false,
  setFilterOpen: filterOpen => set({ filterOpen }),
  filterCount: 0,
  setFilterCount: filterCount => set({ filterCount })
}))
