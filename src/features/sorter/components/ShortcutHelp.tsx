import { X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/shared/components/ui/button"
import { Kbd, KbdGroup } from "@/shared/components/ui/kbd"
import { useShortcutHints } from "@/shared/stores/shortcut-hints.store"

/**
 * A legend of the five shortcuts that matter most, under the canvas on desktop (design-system/
 * components/ShortcutHelp). Learning them should not need Settings. It can be hidden; the choice is
 * remembered and can be switched back on in Settings > Appearance.
 * @returns The legend, or nothing when the user has hidden it.
 */
export const ShortcutHelp = () => {
  const { t } = useTranslation()
  const show = useShortcutHints(s => s.show)
  const setShow = useShortcutHints(s => s.setShow)
  if (!show) return null

  const items: { keys: React.ReactNode; label: string }[] = [
    {
      keys: (
        <KbdGroup>
          <Kbd>1</Kbd>
          <span className="text-muted-foreground">–</span>
          <Kbd>9</Kbd>
        </KbdGroup>
      ),
      label: t("shortcutHelp.sort")
    },
    {
      keys: (
        <KbdGroup>
          <Kbd>←</Kbd>
          <Kbd>→</Kbd>
        </KbdGroup>
      ),
      label: t("shortcutHelp.navigate")
    },
    { keys: <Kbd>Space</Kbd>, label: t("shortcutHelp.next") },
    { keys: <Kbd>U</Kbd>, label: t("shortcutHelp.unsorted") },
    {
      keys: (
        <KbdGroup>
          <Kbd>Ctrl</Kbd>
          <Kbd>Z</Kbd>
        </KbdGroup>
      ),
      label: t("shortcutHelp.undo")
    }
  ]

  return (
    <div
      data-slot="shortcut-help"
      aria-label={t("shortcutHelp.aria")}
      role="group"
      className="hidden items-center gap-x-5 gap-y-1 rounded-md border border-border bg-surface px-3 py-1.5 text-[13px] text-muted-foreground lg:flex lg:flex-wrap"
    >
      {items.map(item => (
        <span key={item.label} className="flex items-center gap-2">
          {item.keys}
          {item.label}
        </span>
      ))}
      <Button
        variant="ghost"
        size="icon-sm"
        className="ml-auto"
        aria-label={t("shortcutHelp.hide")}
        onClick={() => setShow(false)}
      >
        <X />
      </Button>
    </div>
  )
}
