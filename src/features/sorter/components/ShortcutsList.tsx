import { useTranslation } from "react-i18next"

import { ShortcutHelp, type ShortcutGroup } from "@/shared/components/ui/shortcut-help"

/**
 * The grouped shortcut guide (design-system/components/ShortcutHelp), shown in Settings > Shortcuts and
 * opened with `?`. It lists only shortcuts that work in NATA.
 * @returns The guide.
 */
export const ShortcutsList = () => {
  const { t } = useTranslation()
  const space = t("shortcutHelp.keySpace")
  const groups: ShortcutGroup[] = [
    {
      title: t("shortcutHelp.groupSort"),
      items: [
        {
          keys: ["1"],
          to: ["9"],
          label: t("shortcuts.sortToFolder"),
          description: t("shortcuts.sortToFolderHint")
        },
        { keys: ["Mod", "Z"], label: t("shortcuts.undo") },
        { keys: ["U"], label: t("shortcuts.jumpUnsorted") }
      ]
    },
    {
      title: t("shortcutHelp.groupCatalog"),
      items: [
        {
          keys: ["Shift", "1"],
          to: ["5"],
          label: t("shortcuts.rating"),
          description: t("shortcuts.ratingHint")
        },
        { keys: ["Shift", "0"], label: t("shortcuts.ratingClear") },
        {
          keys: ["Shift", "6"],
          to: ["9"],
          label: t("shortcuts.label"),
          description: t("shortcuts.labelHint")
        },
        { keys: ["P"], label: t("shortcuts.pick") },
        { keys: ["X"], label: t("shortcuts.reject") }
      ]
    },
    {
      title: t("shortcutHelp.groupNavigate"),
      items: [
        { keys: ["←"], or: ["→"], label: t("shortcuts.navPhotos") },
        { keys: [space], label: t("shortcuts.nextPhoto") }
      ]
    },
    {
      title: t("shortcutHelp.groupSelect"),
      items: [
        { keys: ["Mod", "A"], label: t("shortcuts.selectAll") },
        { keys: ["Shift", t("shortcutHelp.keyClick")], label: t("shortcuts.rangeSelect") },
        { keys: ["Esc"], label: t("shortcuts.clearSelection") }
      ]
    },
    {
      title: t("shortcutHelp.groupGeneral"),
      items: [
        { keys: ["?"], label: t("shortcuts.openGuide") },
        { keys: ["Mod", ","], label: t("shortcuts.openSettings") }
      ]
    }
  ]

  return (
    <div className="grid gap-4">
      <ShortcutHelp groups={groups} />
      <p className="text-xs text-muted-foreground">{t("shortcuts.footer")}</p>
    </div>
  )
}
