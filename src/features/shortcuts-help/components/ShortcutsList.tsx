import { useTranslation } from "react-i18next"

import { ShortcutHelp } from "@/shared/components/ui/shortcut-help"
import { buildShortcutGroups } from "../helpers"

/**
 * The grouped shortcut guide (design-system/components/ShortcutHelp), shown in Settings > Shortcuts and
 * opened with `?`. It lists only shortcuts that work in NATA.
 * @returns The guide.
 */
export const ShortcutsList = () => {
  const { t } = useTranslation()

  return (
    <div className="grid gap-4">
      <ShortcutHelp groups={buildShortcutGroups(t)} />
      <p className="text-xs text-muted-foreground">{t("shortcuts.footer")}</p>
    </div>
  )
}
