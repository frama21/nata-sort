import { create } from "zustand"

/** The Settings tabs; the dialog opens on `shortcuts` unless another tab is asked for. */
export type SettingsTab = "shortcuts" | "appearance" | "about" | "changelog"

interface SettingsDialogState {
  open: boolean
  /** The tab to land on when the dialog opens. */
  tab: SettingsTab
  /** Opens the dialog on a tab (Shortcuts by default); anything can call it, e.g. the start screen's About link. */
  show: (tab?: SettingsTab) => void
  setOpen: (open: boolean) => void
}

/** Whether the Settings dialog is open and on which tab (the dialog itself is in `app/layouts/settings`). */
export const useSettingsDialog = create<SettingsDialogState>(set => ({
  open: false,
  tab: "shortcuts",
  show: (tab = "shortcuts") => set({ open: true, tab }),
  setOpen: open => set({ open })
}))
