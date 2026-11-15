import type { ComponentProps, ReactNode } from "react"

import { cn } from "@/shared/lib/utils"

// The bottom action bar of a phone (design-system/components/ActionBar): under 720 px it stands in for
// the top bar's centre tool, the canvas toolbar and the selection bar. It sticks to the bottom of the screen,
// 56 px high plus the safe area, with 2 to 4 actions of equal width: a 20 px icon over a 12 px label,
// at least 44 px to touch, at most one of them the main action in the accent colour.

/**
 * The bar.
 * @param props The component props.
 * @param props.label Accessible name of the bar.
 * @param props.className Extra classes (the entrance animation).
 * @param props.children The actions.
 * @returns The bar.
 */
export const ActionBar = ({
  label,
  className,
  children
}: {
  label: string
  className?: string
  children: ReactNode
}) => (
  <nav
    aria-label={label}
    data-slot="action-bar"
    className={cn(
      "fixed inset-x-0 bottom-0 z-(--z-panel) grid min-h-14 auto-cols-fr grid-flow-col border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] min-[720px]:hidden",
      className
    )}
  >
    {children}
  </nav>
)

/**
 * One action of the bar.
 * @param props The button attributes plus `icon`, `label` and `primary`.
 * @param props.icon The 20 px icon.
 * @param props.label The 12 px label under it; it is the button's name.
 * @param props.primary Marks the one main action: icon and label in the accent colour.
 * @param props.className Extra classes.
 * @returns The action.
 */
export const ActionBarItem = ({
  icon,
  label,
  primary,
  className,
  ...props
}: Omit<ComponentProps<"button">, "children"> & { icon: ReactNode; label: string; primary?: boolean }) => (
  <button
    type="button"
    data-primary={primary ? "true" : undefined}
    className={cn(
      "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-md text-xs leading-4 text-muted-foreground outline-none select-none active:text-foreground focus-visible:shadow-[inset_0_0_0_2px_var(--focus-inner),inset_0_0_0_4px_var(--focus-outer)] disabled:opacity-40 data-[primary=true]:text-accent-strong [&_svg]:size-5",
      className
    )}
    {...props}
  >
    {icon}
    <span>{label}</span>
  </button>
)
