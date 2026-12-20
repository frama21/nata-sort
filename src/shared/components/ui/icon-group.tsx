import { type ReactNode } from "react"

import { WithTooltip } from "@/shared/components/ui/tooltip"
import { cn } from "@/shared/lib/utils"

// design-system/components/FilterBar ("Deret ikon langsung"): a box of icon buttons, used by the filter row (grid) and by
// the marks row (phone, single view).

/** A box of icon buttons (28 px high, 44 px on touch) holding one filter: Rating, Label or Flag. */
export const Group = ({
  name,
  role,
  className,
  children
}: {
  name: string
  role: "radiogroup" | "group"
  className?: string
  children: ReactNode
}) => (
  <div
    role={role}
    aria-label={name}
    className={cn(
      "flex h-7 shrink-0 items-center gap-0.5 rounded-md border border-border bg-surface px-1 pointer-coarse:h-10",
      className
    )}
  >
    {children}
  </div>
)

/** One 24 px icon button of a group (36 px on touch), named and with the name as its tooltip. */
export const IconButton = ({
  name,
  kbd,
  on,
  radio,
  onClick,
  children
}: {
  name: string
  /** The shortcut of the action, shown in the tooltip. */
  kbd?: string
  on: boolean
  radio?: boolean
  onClick: () => void
  children: ReactNode
}) => (
  <WithTooltip label={name} kbd={kbd}>
    <button // NOSONAR: a radio drawn as an icon button; <input type="radio"> cannot hold the icon child
      type="button"
      role={radio ? "radio" : undefined}
      aria-checked={radio ? on : undefined}
      aria-pressed={radio ? undefined : on}
      aria-label={name}
      onClick={onClick}
      className={cn(
        "focus-ring inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm transition-colors duration-(--dur-fast) ease-(--ease-out) pointer-coarse:size-8",
        on ? "bg-accent-soft text-foreground" : "text-subtle hover:text-foreground"
      )}
    >
      {children}
    </button>
  </WithTooltip>
)
