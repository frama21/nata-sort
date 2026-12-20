import type { TFunction } from "i18next"

import type { ShortcutGroup } from "@/shared/components/ui/shortcut-help"

/**
 * The grouped guide of the shortcuts that work in NATA (Settings > Shortcuts).
 * @param t The translate function.
 * @returns The groups, in display order.
 */
export const buildShortcutGroups = (t: TFunction): ShortcutGroup[] => {
  const space = t("shortcutHelp.keySpace")
  return [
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
}
