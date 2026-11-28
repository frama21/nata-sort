import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2Icon } from "lucide-react"

import { WithTooltip } from "@/shared/components/ui/tooltip"
import { cn } from "@/shared/lib/utils"

// One button for every action (design-system/components/Button): six variants for the shape, three
// colours, three sizes, a round icon mode, `block`, prepend/append icons and a loader. The colour comes
// from the `--b-*` custom properties that `[data-color]` sets in globals.css, so a variant is written
// once for all three colours. Hover applies to a mouse only (the `hover:` variant is gated).

const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-md border border-transparent font-medium transition-[color,background-color,border-color,scale] duration-(--dur-fast) ease-(--ease-out) outline-none select-none active:scale-[calc(1-0.03*var(--motion))] disabled:pointer-events-none disabled:opacity-50 aria-busy:pointer-events-none aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 pointer-coarse:min-h-11",
  {
    variants: {
      variant: {
        // Full fill with a shadow: for an action floating over the canvas or a photo.
        elevated: "bg-(--b-fill) text-(--b-on) shadow-e1 hover:bg-[color-mix(in_srgb,var(--b-fill)_92%,black)]",
        // Full fill: the main action on a plain surface (accent: one per screen).
        flat: "bg-(--b-fill) text-(--b-on) hover:bg-[color-mix(in_srgb,var(--b-fill)_92%,black)]",
        // Soft background, coloured text: a second action that still stands out.
        tonal: "bg-(--b-soft) text-(--b-text) hover:bg-[color-mix(in_srgb,var(--fg)_6%,var(--b-soft))]",
        // A line and nothing else: the companion action (default).
        outlined:
          "border-(--b-line) bg-transparent text-(--b-text) hover:bg-[color-mix(in_srgb,var(--fg)_6%,transparent)] aria-expanded:bg-[color-mix(in_srgb,var(--fg)_6%,transparent)]",
        // No background or line until hovered or pressed: toolbars, dense rows, actions in a toast or dialog.
        text: "text-(--b-text) hover:bg-[color-mix(in_srgb,var(--fg)_6%,transparent)] aria-expanded:bg-[color-mix(in_srgb,var(--fg)_6%,transparent)]",
        // No background at all, even on hover (an underline instead): a small action inside text.
        plain: "text-(--b-text) underline-offset-4 hover:underline"
      },
      color: { neutral: "", accent: "", danger: "" },
      size: {
        small: "h-(--control-sm) gap-1.5 px-3 text-[13px] [&_svg:not([class*='size-'])]:size-4",
        regular: "h-(--control) gap-2 px-4 text-sm [&_svg:not([class*='size-'])]:size-4",
        large: "h-(--control-lg) gap-2 px-6 text-base [&_svg:not([class*='size-'])]:size-5"
      },
      // A round, icon-only button: as wide as it is tall.
      icon: { true: "aspect-square rounded-full px-0 pointer-coarse:min-w-11", false: "" },
      block: { true: "w-full", false: "" }
    },
    defaultVariants: { variant: "outlined", color: "neutral", size: "regular", icon: false, block: false }
  }
)

type ButtonProps = Omit<React.ComponentProps<"button">, "color"> &
  VariantProps<typeof buttonVariants> & {
    /** Icon-only mode: the children are the icon; `label` is then required. */
    icon?: boolean
    /** Accessible name and tooltip of an icon button. */
    label?: string
    /** The action's keyboard shortcut, shown in the icon button's tooltip (e.g. "Ctrl Z"). */
    kbd?: string
    /** An icon before the text (an action: download, folder, bin). */
    prependIcon?: React.ReactNode
    /** An icon after the text (a direction or a menu: a chevron). */
    appendIcon?: React.ReactNode
    /** Hides the content (the width stays) and shows a spinner; sets `aria-busy` and ignores clicks. */
    loading?: boolean
  }

function Button({
  className,
  variant = "outlined",
  color = "neutral",
  size = "regular",
  icon = false,
  block = false,
  label,
  kbd,
  prependIcon,
  appendIcon,
  loading = false,
  onClick,
  children,
  ...props
}: ButtonProps) {
  const button = (
    <button
      data-slot="button"
      data-variant={variant}
      data-color={color}
      data-size={size}
      aria-label={icon ? label : undefined}
      aria-busy={loading || undefined}
      className={cn(buttonVariants({ variant, color, size, icon, block, className }))}
      onClick={loading ? undefined : onClick}
      {...props}
    >
      {loading && <Loader2Icon aria-hidden className="absolute animate-spin" />}
      <span className={cn("inline-flex items-center justify-center gap-[inherit]", loading && "invisible")}>
        {prependIcon}
        {children}
        {appendIcon}
      </span>
    </button>
  )
  return icon && label ? (
    <WithTooltip label={label} kbd={kbd}>
      {button}
    </WithTooltip>
  ) : (
    button
  )
}

// oxlint-disable-next-line react/only-export-components
export { Button, buttonVariants }
