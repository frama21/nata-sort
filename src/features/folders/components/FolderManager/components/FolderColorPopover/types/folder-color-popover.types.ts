import type { ReactNode } from "react"

export interface FolderColorPopoverProps {
  /** Whether the popover is shown. */
  open: boolean
  /** Called when it opens or closes (Escape, an outside click). */
  onOpenChange: (open: boolean) => void
  /** The folder's colour now: a preset class, a custom hex, or the legacy `bg-folder-8` (none chosen). */
  current: string
  /** Called with the colour chosen: a preset class or a hex (once per commit). */
  onPick: (color: string) => void
  /** The menu button the popover is anchored to. */
  children: ReactNode
}

/** Which pane the popover shows: the preset grid or the custom colour picker. */
export type ColorPopoverView = "grid" | "custom"
