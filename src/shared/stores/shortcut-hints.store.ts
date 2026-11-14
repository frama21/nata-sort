import { create } from "zustand"

const KEY = "nata-sort-shortcut-hints"

const read = (): boolean => {
  try {
    return localStorage.getItem(KEY) !== "false"
  } catch {
    return true
  }
}

interface ShortcutHintsState {
  /** Whether the legend of the main shortcuts is shown under the canvas (on by default, per app). */
  show: boolean
  setShow: (show: boolean) => void
}

/** The user's choice to show or hide the shortcut legend (`ShortcutHelp`); remembered in this browser. */
export const useShortcutHints = create<ShortcutHintsState>(set => ({
  show: read(),
  setShow: show => {
    try {
      localStorage.setItem(KEY, String(show))
    } catch {
      // Storage unavailable: the choice still applies for this session.
    }
    set({ show })
  }
}))
