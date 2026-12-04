import { useTranslation } from "react-i18next"

import { Banner } from "@/shared/components/ui/banner"
import { Button } from "@/shared/components/ui/button"
import { applyUpdate, dismissUpdate, usePwaStore } from "@/shared/stores/pwa.store"
import { useSaveStore } from "@/shared/stores/save.store"

/**
 * A banner (design-system/components/Banner) under the top bar while a new version waits. It never reloads by itself: "Reload"
 * (disabled while a save is running) activates it, "Later" hides the bar until the next load.
 * It sits in the flow rather than floating, so it covers no controls. The live region stays
 * mounted so screen readers announce the text when it appears.
 */
export const UpdateBanner = () => {
  const { t } = useTranslation()
  const visible = usePwaStore(s => s.updateReady && !s.updateDismissed)
  const saving = useSaveStore(s => s.pending > 0)

  return (
    <div className="empty:hidden px-3 pt-3 md:px-4">
      {visible && (
        <Banner
          title={t("pwa.updateTitle")}
          action={
            <>
              <Button variant="flat" color="accent" size="small" onClick={applyUpdate} disabled={saving}>
                {saving ? t("statusbar.saving") : t("pwa.reload")}
              </Button>
              <Button variant="text" size="small" onClick={dismissUpdate}>
                {t("pwa.later")}
              </Button>
            </>
          }
        >
          {t("pwa.updateBody")}
        </Banner>
      )}
    </div>
  )
}
