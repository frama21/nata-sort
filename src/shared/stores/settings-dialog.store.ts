import { create } from "zustand"

/** The Settings tabs (design-system/components/SettingsDialog). */
export type SettingsTab = "shortcuts" | "appearance" | "about" | "claude" | "changelog"

interface SettingsDialogState {
  open: boolean
  /** The tab the dialog opens on: the last one used, About at first. */
  tab: SettingsTab
  /** Opens the dialog on a tab, or on the last one used; anything can call it, e.g. the start screen's About link. */
  show: (tab?: SettingsTab) => void
  setOpen: (open: boolean) => void
  /** Remembers the tab the user switched to. */
  setTab: (tab: SettingsTab) => void
  /** The Suite workflow dialog (opened from the Help menu or Settings > About). */
  suiteOpen: boolean
  setSuiteOpen: (open: boolean) => void
}

/** Whether the Settings dialog is open and on which tab (the dialog itself is in `app/layouts/settings`). */
export const useSettingsDialog = create<SettingsDialogState>(set => ({
  open: false,
  tab: "about",
  show: tab => set(state => ({ open: true, tab: tab ?? state.tab })),
  setOpen: open => set({ open }),
  setTab: tab => set({ tab }),
  suiteOpen: false,
  setSuiteOpen: suiteOpen => set({ suiteOpen })
}))
