import { useTranslation } from "react-i18next"

import { ActivityIndicator } from "@/shared/components/feedback/ActivityIndicator"
import { useActivity } from "@/shared/lib/useActivity"

interface StatusBarProps {
  total: number
  unsorted: number
  selected: number
}

/**
 * Desktop status bar (design-system/components/StatusBar, 24 px): the activity indicator on the left (idle:
 * a check and "Saved"; busy: a spinner and what is happening), tabular counts on the right. Hidden below
 * the desktop breakpoint, where the indicator sits in the top bar instead.
 * @returns The status bar.
 */
export const StatusBar = ({ total, unsorted, selected }: StatusBarProps) => {
  const { t } = useTranslation()
  const activity = useActivity()
  return (
    <footer className="flex h-6 shrink-0 items-center gap-4 border-t border-border bg-surface px-3 text-xs text-muted-foreground max-[719px]:hidden">
      <ActivityIndicator activity={activity} flush />
      <div className="ml-auto flex gap-4">
        <span className="tabular-nums">{t("statusbar.photos", { count: total })}</span>
        <span className="tabular-nums">{t("statusbar.left", { count: unsorted })}</span>
        {selected > 0 && <span className="tabular-nums">{t("editor.selectedCount", { count: selected })}</span>}
      </div>
    </footer>
  )
}
