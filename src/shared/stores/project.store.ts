import { create } from "zustand"

/** What the top bar's project menu can do with the open project; set by the feature that owns the session. */
export interface ProjectActions {
  /** The project's id in the recent list (its URL, `/project/:id`), or null until it is saved there. */
  id: string | null
  /** Gives the project a display name (the recent list and the top bar). */
  rename: (name: string) => void
  /** Closes this project and opens another one from the recent list. */
  switchTo: (id: string) => void
}

interface ProjectState {
  /** Name of the open project folder, or null when none is open. */
  name: string | null
  /** Closes the open project; set by the feature that owns the session. */
  close: (() => void) | null
  /** The project menu's other actions; null while none is open. */
  actions: ProjectActions | null
  open: (name: string, close: () => void, actions?: ProjectActions) => void
  clear: () => void
}

/** Lets the top bar show the project's menu (rename, switch, close) without owning the sorter session. */
export const useProjectStore = create<ProjectState>(set => ({
  name: null,
  close: null,
  actions: null,
  open: (name, close, actions) => set({ name, close, actions: actions ?? null }),
  clear: () => set({ name: null, close: null, actions: null })
}))
