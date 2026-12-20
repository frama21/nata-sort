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
  { keys: ["Mod", "Z"], label: t("shortcutHelp.undo") }
]
