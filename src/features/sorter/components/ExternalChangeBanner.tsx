import { useState } from "react"
import { useTranslation } from "react-i18next"

import { Banner } from "@/shared/components/ui/banner"
import { Button } from "@/shared/components/ui/button"

/**
 * The warning banner over the work area when the project database changed outside NATA while NATA has unsaved
 * changes (design-system/components/Banner, "Diubah dari luar"). One of its two actions must be chosen, so it has
 * no close button; NATA saves nothing on its own while it is shown.
 * @param props The component props.
 * @param props.show Whether to show it.
 * @param props.onReload Takes the other version: reloads the project in place.
 * @param props.onKeep Keeps this version; the next save replaces the file on disk.
 * @returns The banner, or nothing.
 */
export const ExternalChangeBanner = ({
  show,
  onReload,
  onKeep
}: {
  show: boolean
  onReload: () => Promise<void>
  onKeep: () => Promise<void>
}) => {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  if (!show) return null
  return (
    <div className="bg-canvas px-3 pt-3">
      <Banner
        tone="warning"
        title={t("sorter.externalTitle")}
        action={
          <>
            <Button
              variant="outlined"
              size="small"
              loading={busy}
              onClick={() => {
                setBusy(true)
                void onReload().finally(() => setBusy(false))
              }}
            >
              {t("sorter.externalReload")}
            </Button>
            <Button variant="text" size="small" disabled={busy} onClick={() => void onKeep()}>
              {t("sorter.externalKeep")}
            </Button>
          </>
        }
      >
        {t("sorter.externalBody")}
      </Banner>
    </div>
  )
}
