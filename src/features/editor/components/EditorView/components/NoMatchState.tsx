import { useTranslation } from "react-i18next"
import { SearchX } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { EmptyState } from "@/shared/components/ui/empty-state"

import type { NoMatchStateProps } from "../types"

/**
 * What the viewer and the grid show when the filter lets no photo through, with the way to reset it.
 * @returns The empty state.
 */
export const NoMatchState = ({ onReset }: NoMatchStateProps) => {
  const { t } = useTranslation()
  return (
    <EmptyState
      icon={<SearchX />}
      title={t("filter.emptyTitle")}
      action={<Button onClick={onReset}>{t("filter.emptyReset")}</Button>}
      className="min-h-48 flex-1"
    >
      {t("filter.emptyBody")}
    </EmptyState>
  )
}
