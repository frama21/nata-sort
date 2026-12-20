import { useState } from "react"
import { useTranslation } from "react-i18next"
import { X } from "lucide-react"

import { Banner } from "@/shared/components/ui/banner"
import { Button } from "@/shared/components/ui/button"

import type { CatalogDamage } from "@/shared/types/file-system.types"

/**
 * The danger banner over the work area while the shared catalog is damaged (design-system/components/Banner,
 * "Katalog rusak"): one action, "Restore from backup" when a valid backup exists, else "Start a new catalog".
 * The close button hides it for this session; the catalog then stays read-only.
 * @param props The component props.
 * @param props.damage The damage, or null when the catalog is fine.
 * @param props.onRecover Repairs the catalog (the damaged file is first copied aside).
 * @param props.onDismiss Hides the banner for the session.
 * @returns The banner, or nothing.
 */
export const CatalogDamageBanner = ({
  damage,
  onRecover,
  onDismiss
}: {
  damage: CatalogDamage | null
  onRecover: () => Promise<void>
  onDismiss: () => void
}) => {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  if (!damage || damage.hidden) return null
  return (
    <div className="bg-canvas px-3 pt-3">
      <Banner
        tone="danger"
        title={t("catalog.damagedTitle")}
        action={
          <>
            <Button
              size="small"
              loading={busy}
              onClick={() => {
                setBusy(true)
                void onRecover().finally(() => setBusy(false))
              }}
            >
              {t(damage.backup ? "catalog.restore" : "catalog.startNew")}
            </Button>
            <Button variant="text" icon size="small" label={t("common.close")} onClick={onDismiss}>
              <X />
            </Button>
          </>
        }
      >
        {t("catalog.damagedBody")}
      </Banner>
    </div>
  )
}
