/** The tabs of the Settings dialog, in display order. */
export const SETTINGS_TABS = ["about", "appearance", "shortcuts", "claude", "changelog"] as const

// Vertical list beside the content on desktop; a scrollable row under the title on phones.
export const TAB_LIST =
  "[&_[data-slot=tabs-indicator]]:hidden h-auto w-full shrink-0 flex-row items-stretch justify-start gap-1 overflow-x-auto rounded-none border-0 border-b bg-transparent p-2 pointer-coarse:h-auto sm:w-44 sm:flex-col sm:overflow-visible sm:border-r sm:border-b-0 sm:p-3"
// The selected section has a neutral surface-3 background (design-system/components/SettingsDialog), not the accent line.
export const TAB_TRIGGER =
  "flex-none justify-start px-3 text-sm hover:bg-surface data-active:bg-surface-hover data-active:hover:bg-surface-hover"
export const TAB_PANEL =
  "h-full overflow-y-auto overscroll-contain p-5 sm:p-6 [scrollbar-width:thin] [scrollbar-color:var(--border-strong)_transparent]"
