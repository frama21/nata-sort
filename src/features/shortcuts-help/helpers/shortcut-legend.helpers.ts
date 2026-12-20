import type { TFunction } from "i18next"

import type { Shortcut } from "@/shared/components/ui/shortcut-help"

/**
 * The few shortcuts that matter most, shown as a legend under the canvas.
 * @param t The translate function.
 * @returns The legend items, in display order.
 */
export const buildLegendItems = (t: TFunction): Shortcut[] => [
  { keys: ["1"], to: ["9"], label: t("shortcutHelp.sort") },
  { keys: ["←"], or: ["→"], label: t("shortcutHelp.navigate") },
  { keys: ["Shift", "1"], to: ["5"], label: t("shortcutHelp.rating") },
  { keys: ["U"], label: t("shortcutHelp.unsorted") },
  { keys: ["Mod", "Z"], label: t("shortcutHelp.undo") },
  { keys: ["?"], label: t("shortcutHelp.all") }
]
