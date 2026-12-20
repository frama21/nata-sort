import type { ReactNode } from "react"
import { CheckCircle2, CircleAlert, Info, TriangleAlert } from "lucide-react"

import { cn } from "@/shared/lib/utils"

// A message that stays above the work area until its cause is gone (design-system/components/Banner).
// Success, warning and danger also have a coloured border, not only a coloured icon; danger is an alert.

type BannerTone = "info" | "success" | "warning" | "danger"

const ICON: Record<BannerTone, ReactNode> = {
  info: <Info className="text-muted-foreground" />,
  success: <CheckCircle2 className="text-success" />,
  warning: <TriangleAlert className="text-warning" />,
  danger: <CircleAlert className="text-destructive" />
}

const BORDER: Record<BannerTone, string> = {
  info: "border-border",
  success: "border-success",
  warning: "border-warning",
  danger: "border-destructive"
}

/**
 * The banner.
 * @param props The component props.
 * @param props.tone `info` (default), `success`, `warning` or `danger`.
 * @param props.title What happened.
 * @param props.children What it means and the next step.
 * @param props.action The action buttons, at the right and centred on the banner.
 * @returns The banner.
 */
export const Banner = ({
  tone = "info",
  title,
  children,
  action
}: {
  tone?: BannerTone
  title: string
  children?: ReactNode
  action?: ReactNode
}) => (
  <div // NOSONAR: the role switches between alert and status; <output> has no alert equivalent
    data-slot="banner"
    role={tone === "danger" ? "alert" : "status"}
    className={cn("flex items-start gap-3 rounded-md border bg-surface p-3", BORDER[tone])}
  >
    <span aria-hidden className="inline-flex [&_svg]:size-4">
      {ICON[tone]}
    </span>
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="text-sm font-medium">{title}</span>
      {children && <span className="text-xs text-muted-foreground">{children}</span>}
    </div>
    {action && <div className="flex flex-none items-center gap-2 self-center">{action}</div>}
  </div>
)
