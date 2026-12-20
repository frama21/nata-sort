import { X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/shared/components/ui/button"
import { ShortcutHelp as Legend } from "@/shared/components/ui/shortcut-help"
import { useMediaQuery } from "@/shared/lib/useMediaQuery"
import { useShortcutHints } from "@/shared/stores/shortcut-hints.store"
import { buildLegendItems } from "../helpers"

/**
 * A legend of the shortcuts that matter most, under the canvas on desktop (design-system/components/
 * ShortcutHelp). Learning them should not need Settings. It can be hidden; the choice is remembered and
 * can be switched back on in Settings > Appearance.
 * @returns The legend, or nothing when the user has hidden it.
 */
export const ShortcutHelp = () => {
  const { t } = useTranslation()
  const show = useShortcutHints(s => s.show)
  const setShow = useShortcutHints(s => s.setShow)
  const hasKeyboard = !useMediaQuery("(pointer: coarse) and (hover: none)")
  // Only with the full three-column layout (1080 px and up), even with a keyboard in a narrower window.
  const wide = useMediaQuery("(min-width: 1080px)")
  if (!show || !hasKeyboard || !wide) return null

  return (
    <Legend
      items={buildLegendItems(t)}
      trailing={
        <Button
          variant="text"
          icon
          size="small"
          className="ml-auto"
          label={t("shortcutHelp.hide")}
          onClick={() => setShow(false)}
        >
          <X />
        </Button>
      }
    />
  )
}
