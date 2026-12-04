import type { ComponentProps } from "react"

import { WithTooltip } from "@/shared/components/ui/tooltip"
import { cn } from "@/shared/lib/utils"

// A colour circle in a radio group (design-system/components/SwatchPicker): a 1 px inner border, and when
// chosen a 2 px background ring then a 2 px foreground ring (never the accent: the colour belongs to the
// content). Keyboard focus adds the suite's two-tone ring outside it. The group owns the roving tabIndex
// and arrow keys; `sm` is the folder palette, `md` the accent picker.

const SIZE = {
  sm: "size-5 pointer-coarse:size-8",
  md: "size-7 pointer-coarse:size-11"
}

/**
 * One swatch of a colour radio group.
 * @param props The button props, plus the ones below.
 * @param props.selected Whether this colour is the chosen one (`aria-checked` and the two rings, no check mark).
 * @param props.size `sm` (default) or `md`.
 * @param props.className The class that paints the colour.
 * @param props.kbd The colour's shortcut, shown in the tooltip (its `aria-label`, the colour's name).
 * @returns The radio button, with the colour's name as its tooltip.
 */
export const SwatchRadio = ({
  selected,
  size = "sm",
  className,
  kbd,
  ...props
}: Omit<ComponentProps<"button">, "children" | "role"> & {
  selected: boolean
  size?: keyof typeof SIZE
  kbd?: string
}) => {
  const swatch = (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      tabIndex={selected ? 0 : -1}
      data-slot="swatch-radio"
      className={cn(
        "rounded-full border border-border outline-none",
        SIZE[size],
        selected
          ? "shadow-[0_0_0_2px_var(--surface-2),0_0_0_4px_var(--fg)] focus-visible:shadow-[0_0_0_2px_var(--surface-2),0_0_0_4px_var(--fg),0_0_0_6px_var(--focus-inner),0_0_0_8px_var(--focus-outer)]"
          : "focus-ring",
        className
      )}
      {...props}
    />
  )
  const name = props["aria-label"]
  return name ? (
    <WithTooltip label={name} kbd={kbd}>
      {swatch}
    </WithTooltip>
  ) : (
    swatch
  )
}
