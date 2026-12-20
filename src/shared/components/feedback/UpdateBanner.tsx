import { useTranslation } from "react-i18next"

import { Banner } from "@/shared/components/ui/banner"
import { Button } from "@/shared/components/ui/button"
import { applyUpdate, usePwaStore } from "@/shared/stores/pwa.store"
import { usePendingSaves } from "@/shared/lib/usePendingSaves"

/**
 * A banner (design-system/components/Banner) under the top bar while a new version waits. It never reloads by itself: "Reload"
 * (disabled while a save is running) activates it; there is no "Later": a new version is always taken, and the
 * router brings the user back to the same place.
 * It sits in the flow rather than floating, so it covers no controls. The live region stays
 * mounted so screen readers announce the text when it appears.
 */
export const UpdateBanner = () => {
  const { t } = useTranslation()
  const visible = usePwaStore(s => s.updateReady)
  const saving = usePendingSaves() > 0

  return (
    <div className="empty:hidden px-3 pt-3 md:px-4">
      {visible && (
        <Banner
          title={t("pwa.updateTitle")}
          action={
            <Button variant="flat" color="accent" size="small" onClick={applyUpdate} disabled={saving}>
              {saving ? t("statusbar.saving") : t("pwa.reload")}
            </Button>
          }
        >
          {t("pwa.updateBody")}
        </Banner>
      )}
    </div>
  )
}
