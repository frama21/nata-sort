import { create } from "zustand"

/** How the open project's photos are shown: one at a time, or as a grid. */
export type ViewMode = "single" | "grid"

interface ViewModeState {
  viewMode: ViewMode
  setViewMode: (mode: ViewMode) => void
  /** Phones: the photo details sheet, opened from the top bar's Info button. */
  detailsOpen: boolean
  setDetailsOpen: (open: boolean) => void
}

/**
 * The Single or Grid choice. The top bar shows the switch (design-system TopBar `center`) and the editor
 * reads it, so it lives here; the editor resets it to Single when the project closes.
 */
export const useViewMode = create<ViewModeState>(set => ({
  viewMode: "single",
  setViewMode: viewMode => set({ viewMode }),
  detailsOpen: false,
  setDetailsOpen: detailsOpen => set({ detailsOpen })
}))
