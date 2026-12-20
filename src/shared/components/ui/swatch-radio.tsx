import type { ComponentProps, CSSProperties } from "react"
import { Plus } from "lucide-react"

import { isHexColor, type HexColor } from "@/core/project"
import { WithTooltip } from "@/shared/components/ui/tooltip"
import { cn } from "@/shared/lib/utils"

// A colour circle in a radio group (design-system/components/SwatchPicker): a 1 px inner border, and when
// chosen a 2 px background ring then a 2 px foreground ring (never the accent: the colour belongs to the
// content). Keyboard focus adds the suite's two-tone ring outside it. The group owns the roving tabIndex
// and arrow keys; `sm` is the folder palette, `md` the accent picker, `xs` the compact marks row. The `custom` variant is the cell that opens
// the colour picker: a rainbow ring with a plus, or, once a colour is chosen, a circle filled with it.

const SIZE = {
  sm: "size-5 pointer-coarse:size-8",
  // A row of seven in the 240 px left panel (None, five colours, custom): 24 px circles, 4 px apart, fit one line.
  ms: "size-6 pointer-coarse:size-11",
  md: "size-7 pointer-coarse:size-11",
  // The marks bar on a phone: as big as the 22 px rating stars and flag icons beside it, with no growth on touch.
  xs: "size-[22px]"
}

/**
 * One swatch of a colour radio group.
 * @param props The button props, plus the ones below.
 * @param props.selected Whether this colour is the chosen one (`aria-checked` and the two rings, no check mark).
 * @param props.size `sm` (default), `ms`, `md` or `xs`.
 * @param props.className The class that paints the colour.
 * @param props.kbd The colour's shortcut, shown in the tooltip (its `aria-label`, the colour's name).
 * @param props.custom The custom-colour look: a rainbow ring, filled with `fill` once there is one.
 * @param props.trigger A cell that opens something (the picker): a button, not a radio, with a plus while empty.
 * @param props.fill The custom colour the cell shows (painted only when it is a canonical hex).
 * @returns The radio button, with the colour's name as its tooltip.
 */
export const SwatchRadio = ({
  selected,
  size = "sm",
  className,
  kbd,
  custom,
  trigger,
  fill,
  style,
  ...props
}: Omit<ComponentProps<"button">, "children" | "role"> & {
  selected: boolean
  size?: keyof typeof SIZE
  kbd?: string
  custom?: boolean
  trigger?: boolean
  fill?: HexColor | null
}) => {
  const filled = custom && isHexColor(fill)
  const swatch = (
    <button
      type="button"
      {...(trigger ? { "data-selected": selected || undefined } : { role: "radio", "aria-checked": selected })}
      tabIndex={selected ? 0 : -1}
      data-slot="swatch-radio"
      data-filled={filled ? "" : undefined}
      style={filled ? ({ ...style, "--sw-fill": fill } as CSSProperties) : style}
      className={cn(
        "rounded-full border border-border outline-none",
        SIZE[size],
        custom && cn("swatch-rainbow", size === "sm" && "[--ring-w:3px]"),
        selected
          ? "shadow-[0_0_0_2px_var(--surface-2),0_0_0_4px_var(--fg)] focus-visible:shadow-[0_0_0_2px_var(--surface-2),0_0_0_4px_var(--fg),0_0_0_6px_var(--focus-inner),0_0_0_8px_var(--focus-outer)]"
          : "focus-ring",
        className
      )}
      {...props}
    >
      {trigger && custom && !filled && <Plus aria-hidden className="relative size-[45%] text-muted-foreground" />}
    </button>
  )
  const name = props["aria-label"]
  return name ? (
    // A cell that opens something shows its name on hover only: on focus the tooltip would take the first Escape.
    <WithTooltip label={name} kbd={kbd} openOnFocus={!trigger}>
      {swatch}
    </WithTooltip>
  ) : (
    swatch
  )
}
