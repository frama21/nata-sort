import { useTranslation } from "react-i18next"
import { Link, isRouteErrorResponse, useRouteError } from "react-router"
import { AlertTriangleIcon, MapPinOff } from "lucide-react"

import { Button, buttonVariants } from "@/shared/components/ui/button"
import { EmptyState } from "@/shared/components/ui/empty-state"
import { BootSplash } from "@/shared/components/brand/BootSplash"

/** Shown while the first route module loads; continues the splash from `index.html`. */
export const RouteLoading = BootSplash

/** Catch-all for URLs no feature claims. */
export const NotFoundPage = () => {
  const { t } = useTranslation()
  return (
    <EmptyState
      className="h-[70dvh]"
      icon={<MapPinOff />}
      title={t("route.notFound.title")}
      action={
        <Link to="/" className={buttonVariants({ variant: "flat", color: "accent" })}>
          {t("route.backHome")}
        </Link>
      }
    >
      {t("route.notFound.description")}
    </EmptyState>
  )
}

/**
 * Route-level error boundary: a render error or a failed lazy import in one
 * route is contained here, while the navbar and other routes keep working.
 */
export const RouteErrorBoundary = () => {
  const { t } = useTranslation()
  const error = useRouteError()
  console.error("[route]", error)

  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : t("route.error.fallback")

  return (
    <EmptyState
      role="alert"
      className="h-[70dvh]"
      icon={<AlertTriangleIcon className="text-destructive" />}
      title={t("route.error.title")}
      action={
        <Button variant="flat" color="accent" onClick={() => location.reload()}>
          {t("route.reload")}
        </Button>
      }
    >
      {message}
    </EmptyState>
  )
}
