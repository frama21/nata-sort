import { useTranslation } from "react-i18next"
import { AlertCircle } from "lucide-react"

/** What the viewer shows when there is no photo to display. */
export const NoPhoto = () => {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center bg-canvas">
      <div className="text-center">
        <AlertCircle className="mx-auto mb-3 size-10 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{t("viewer.noPhoto")}</p>
      </div>
    </div>
  )
}
