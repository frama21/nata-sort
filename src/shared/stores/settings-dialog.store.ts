import { create } from "zustand"

/** The Settings tabs (design-system/components/SettingsDialog). */
export type SettingsTab = "shortcuts" | "appearance" | "about" | "claude" | "changelog"

interface SettingsDialogState {
  open: boolean
  /** The tab the dialog opens on: About unless the caller asks for another (Help and `?` ask for Shortcuts). */
  tab: SettingsTab
  /**
   * Opens the dialog on a tab, About when none is given; anything can call it, e.g. the start screen's About link.
   * A tab is never carried over from an earlier opening (design-system TopBar, 2026-12-14).
   */
  show: (tab?: SettingsTab) => void
  setOpen: (open: boolean) => void
  /** Follows the tab the user switched to while the dialog is open. */
  setTab: (tab: SettingsTab) => void
  /** The Suite workflow dialog (opened from the Help menu or Settings > About). */
  suiteOpen: boolean
  setSuiteOpen: (open: boolean) => void
}

/**
 * Whether the device has the desktop layout with a mouse or trackpad (720 px and up, fine pointer). Below it Settings
 * has no Shortcuts or MCP tab (design-system SettingsDialog, 2026-12-14).
 */
export const KEYBOARD_LAYOUT_QUERY = "(min-width: 720px) and (pointer: fine)"

/** Whether the Settings dialog is open and on which tab (the dialog itself is in `app/layouts/settings`). */
export const useSettingsDialog = create<SettingsDialogState>(set => ({
  open: false,
  tab: "about",
  show: tab => set({ open: true, tab: tab ?? "about" }),
  setOpen: open => set({ open }),
  setTab: tab => set({ tab }),
  suiteOpen: false,
  setSuiteOpen: suiteOpen => set({ suiteOpen })
}))
