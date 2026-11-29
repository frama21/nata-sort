import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { CheckCircle2, Info, XIcon, XCircle } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { Spinner } from "@/shared/components/ui/spinner"
import { useMediaQuery } from "@/shared/lib/useMediaQuery"
import { isActivityStatus, useStatusStore, type StatusItem } from "@/shared/stores/status.store"

/** How long a success toast stays; errors stay until dismissed, loading until cleared. */
const SUCCESS_MS = 3000
/** How long the exit animation runs before the toast is removed (matches `--dur-base`). */
const EXIT_MS = 200

const Toast = ({ status }: { status: StatusItem }) => {
  const { t } = useTranslation()
  const dismiss = useStatusStore(s => s.dismissStatus)
  // Hover or keyboard focus inside the toast pauses its expiry.
  const [paused, setPaused] = useState(false)
  // Set when dismissal starts: the toast plays its exit, then is removed.
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    if ((status.type !== "success" && status.type !== "info") || paused || leaving) return
    const timer = setTimeout(() => setLeaving(true), SUCCESS_MS)
    return () => clearTimeout(timer)
  }, [status.type, paused, leaving])

  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(() => dismiss(status.id), EXIT_MS)
    return () => clearTimeout(timer)
  }, [leaving, status.id, dismiss])

  return (
    <div
      className={`pointer-events-auto flex max-w-full items-center gap-2 rounded-lg border border-border bg-surface-raised px-3 py-2 text-sm shadow-e1 ${leaving ? "animate-toast-out" : "animate-slide-in-bottom"}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* Status colour lives on the icon only; the message stays foreground. */}
      <span aria-hidden className="grid shrink-0 place-items-center">
        {status.type === "loading" && <Spinner aria-hidden role="presentation" />}
        {status.type === "success" && <CheckCircle2 className="size-4 text-success" />}
        {status.type === "info" && <Info className="size-4 text-muted-foreground" />}
        {status.type === "error" && <XCircle className="size-4 text-destructive" />}
      </span>
      <span className="min-w-0 flex-1 break-words">{status.message}</span>
      {status.type !== "loading" && (
        <Button
          variant="text"
          size="small"
          icon
          label={t("common.close")}
          onClick={() => setLeaving(true)}
          className="-my-1 -mr-1 size-6 shrink-0 pointer-coarse:size-11"
        >
          <XIcon />
        </Button>
      )}
    </div>
  )
}

/**
 * Toast region: bottom-right on desktop, bottom-centre above the action bar on phones. Two
 * always-mounted live regions (polite for progress and success, assertive for errors)
 * so announcements are reliable; it never takes focus.
 */
export const StatusIndicator = () => {
  const statuses = useStatusStore(s => s.statuses)
  const phone = useMediaQuery("(max-width: 767px)") // bottom centre on a phone, bottom right otherwise
  // File activity (sorting, saving, reading) lives in the top bar's ActivityIndicator instead.
  const toasts = statuses.filter(s => !isActivityStatus(s))
  const errors = toasts.filter(s => s.type === "error")
  const others = toasts.filter(s => s.type !== "error")

  const region = (items: StatusItem[], live: "polite" | "assertive") => (
    <div role="status" aria-live={live} aria-atomic="false" className="flex flex-col gap-2">
      {items.map(s => (
        <Toast key={s.id} status={s} />
      ))}
    </div>
  )

  return (
    <div
      data-slot="toast-region"
      data-position={phone ? "bottom-center" : "bottom-right"}
      className="pointer-events-none fixed inset-x-3 z-(--z-toast) flex flex-col gap-2 md:inset-x-auto md:right-4 md:bottom-24 md:w-96 lg:bottom-10"
    >
      {region(errors, "assertive")}
      {region(others, "polite")}
    </div>
  )
}
