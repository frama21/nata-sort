import type { ReactNode } from "react"

import { cn } from "@/shared/lib/utils"

/**
 * An empty or failed screen that invites an action (design-system/components/EmptyState): a 40 px icon, a
 * title that names the state, one sentence about the next step and at most one button. No decoration.
 * @param props The component props.
 * @param props.icon The icon, shown at 40 px.
 * @param props.title Names the state.
 * @param props.children One sentence about the next step.
 * @param props.action The one button.
 * @param props.className Extra classes (a height for a screen-sized area).
 * @param props.role Pass `alert` for a failure.
 * @returns The empty state.
 */
export const EmptyState = ({
  icon,
  title,
  children,
  action,
  className,
  role
}: {
  icon: ReactNode
  title: string
  children?: ReactNode
  action?: ReactNode
  className?: string
  role?: "alert"
}) => (
  <div
    data-slot="empty-state"
    role={role}
    className={cn(
      "flex w-full min-w-0 flex-col items-center justify-center gap-3 px-4 py-8 text-center text-muted-foreground",
      className
    )}
  >
    <span aria-hidden className="[&_svg]:size-10">
      {icon}
    </span>
    <h3 className="text-base leading-[22px] font-semibold text-foreground">{title}</h3>
    {children && <p className="max-w-[36ch]">{children}</p>}
    {action}
  </div>
)
