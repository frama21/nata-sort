import type { ReactNode } from "react"

import type { SortFolder } from "@/core/project"
import type { CatalogFilter } from "@/core/session"

/** Props of `FilterPopover`. */
export interface FilterPopoverProps {
  /** Whether the menu is shown. */
  open: boolean
  /** Called when it opens or closes (an outside press, Escape). */
  onOpenChange: (open: boolean) => void
  /** The filter now. */
  filter: CatalogFilter
  /** Called with the new filter. */
  onChange: (filter: CatalogFilter) => void
  /** The sort folders, offered as chips under the other filters. */
  folders: readonly SortFolder[]
}

/** Props of the private `FilterControls`: the same as the popover without its open state. */
export type FilterControlsProps = Omit<FilterPopoverProps, "open" | "onOpenChange">

/** Props of the private `Captioned`. */
export interface CaptionedProps {
  /** The small muted caption above the group. */
  caption: string
  className?: string
  children: ReactNode
}
