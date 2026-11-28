import { X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/shared/components/ui/button"
import { ShortcutHelp as Legend, type Shortcut } from "@/shared/components/ui/shortcut-help"
import { useMediaQuery } from "@/shared/lib/useMediaQuery"
import { useShortcutHints } from "@/shared/stores/shortcut-hints.store"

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
  // Not on the phone layout either, even with a keyboard (a narrow window): the bottom bars hold the actions.
  const wide = useMediaQuery("(min-width: 720px)")
  if (!show || !hasKeyboard || !wide) return null

  const items: Shortcut[] = [
    { keys: ["1"], to: ["9"], label: t("shortcutHelp.sort") },
    { keys: ["←"], or: ["→"], label: t("shortcutHelp.navigate") },
    { keys: ["Shift", "1"], to: ["5"], label: t("shortcutHelp.rating") },
    { keys: ["U"], label: t("shortcutHelp.unsorted") },
    { keys: ["Mod", "Z"], label: t("shortcutHelp.undo") },
    { keys: ["?"], label: t("shortcutHelp.all") }
  ]

  return (
    <Legend
      items={items}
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
