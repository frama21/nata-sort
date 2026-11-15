import type { ComponentProps } from "react"
import { Check } from "lucide-react"

import { cn } from "@/shared/lib/utils"

// A colour circle in a radio group (design-system/components/SwatchPicker): a 1 px inner border, and when
// chosen a 2 px background ring then a 2 px foreground ring (never the accent: the colour belongs to the
// content). Keyboard focus adds the suite's two-tone ring outside it. The group owns the roving tabIndex
// and arrow keys; `sm` is the folder palette, `md` the accent picker.

const SIZE = {
  sm: "size-5 pointer-coarse:size-8 [&_svg]:size-3",
  md: "size-7 pointer-coarse:size-11 [&_svg]:size-4"
}

/**
 * One swatch of a colour radio group.
 * @param props The button props, plus the ones below.
 * @param props.selected Whether this colour is the chosen one (`aria-checked`, a check mark and the ring).
 * @param props.size `sm` (default) or `md`.
 * @param props.className The class that paints the colour.
 * @returns The radio button.
 */
export const SwatchRadio = ({
  selected,
  size = "sm",
  className,
  ...props
}: Omit<ComponentProps<"button">, "children" | "role"> & { selected: boolean; size?: keyof typeof SIZE }) => (
  <button
    type="button"
    role="radio"
    aria-checked={selected}
    tabIndex={selected ? 0 : -1}
    data-slot="swatch-radio"
    className={cn(
      "grid place-items-center rounded-full border border-border text-brand-ink outline-none",
      SIZE[size],
      selected
        ? "shadow-[0_0_0_2px_var(--surface-2),0_0_0_4px_var(--fg)] focus-visible:shadow-[0_0_0_2px_var(--surface-2),0_0_0_4px_var(--fg),0_0_0_6px_var(--focus-inner),0_0_0_8px_var(--focus-outer)]"
        : "focus-ring",
      className
    )}
    {...props}
  >
    {selected && <Check aria-hidden />}
  </button>
)
