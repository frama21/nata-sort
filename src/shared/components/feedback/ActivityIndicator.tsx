import { useTranslation } from "react-i18next"
import { CheckCircle2 } from "lucide-react"

import { Spinner } from "@/shared/components/ui/spinner"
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
      {/* The group carries the full text as its name (the text itself is dropped under 480 px); the live
          region below announces changes. */}
      <fieldset
        aria-label={text}
        title={text}
        className={cn(
          "m-0 flex min-w-0 items-center border-0 py-1 text-xs text-muted-foreground",
          !flush && "px-2"
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {busy ? (
            <Spinner aria-hidden role="presentation" className="shrink-0 text-foreground" />
          ) : (
            <CheckCircle2 className="size-4 shrink-0 text-success" />
          )}
          <span
            className={cn(
              "min-w-0 truncate max-md:max-w-[11rem] md:max-w-72",
              // Phones: the message comes and goes; the icon stays. Under 480 px only the icon is drawn.
              message === null && "max-md:hidden",
              "max-[479px]:hidden"
            )}
          >
            {text}
          </span>
        </span>
      </fieldset>
      <div role="status" aria-live="polite" className="sr-only">
        {text}
      </div>
    </>
  )
}
