import { useMemo } from "react"
import { useTranslation } from "react-i18next"

import { deriveActivity, type Activity } from "@/shared/lib/activity"
import { usePendingSaves } from "@/shared/lib/usePendingSaves"
import { useStatusStore } from "@/shared/stores/status.store"

/**
 * The current file activity for the top bar: its phase, and what to show.
 * @returns The derived activity, updated as statuses and saves change.
 */
export const useActivity = (): Activity => {
  const { t } = useTranslation()
  const statuses = useStatusStore(s => s.statuses)
  const pending = usePendingSaves()
  return useMemo(() => deriveActivity(statuses, pending, t("statusbar.saving")), [statuses, pending, t])
}
