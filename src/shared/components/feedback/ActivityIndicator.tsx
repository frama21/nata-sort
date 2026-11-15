import { useTranslation } from "react-i18next"
import { CheckCircle2, Loader2Icon } from "lucide-react"

import type { Activity } from "@/shared/lib/activity"
import { cn } from "@/shared/lib/utils"

/**
 * Activity status (design-system/components/StatusBar): a spinner and the message while reading, saving or
 * sorting, a green check and "Saved" when idle. Desktop always shows the message; on phones the icon
 * stays and the message only shows while there is something to say. Failures are not shown here: they
 * are danger toasts. Screen readers get the text through a polite live region.
 * @param props The component props.
 * @param props.activity The current activity.
 * @param props.flush Drops the side padding, for the status bar where it sits at the left edge.
 * @returns The indicator.
 */
export const ActivityIndicator = ({ activity, flush }: { activity: Activity; flush?: boolean }) => {
  const { t } = useTranslation()
  const { phase, message } = activity
  const text = message ?? t("statusbar.saved")
  const busy = phase === "loading" || phase === "saving"

  return (
    <>
      <div className={cn("flex min-w-0 items-center py-1 text-xs text-muted-foreground", !flush && "px-2")}>
        {/* The text is announced by the live region below, so the visible copy is hidden from assistive tech. */}
        <span aria-hidden className="flex min-w-0 items-center gap-2">
          {busy ? (
            <Loader2Icon className="size-4 shrink-0 animate-spin text-foreground" />
          ) : (
            <CheckCircle2 className="size-4 shrink-0 text-success" />
          )}
          <span
            className={cn(
              "min-w-0 truncate max-md:max-w-[11rem] md:max-w-72",
              // Phones: the message comes and goes; the icon stays.
              message === null && "max-md:hidden"
            )}
          >
            {text}
          </span>
        </span>
      </div>
      <div role="status" aria-live="polite" className="sr-only">
        {text}
      </div>
    </>
  )
}
