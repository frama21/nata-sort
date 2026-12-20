import { useTranslation } from "react-i18next"

import { Button } from "@/shared/components/ui/button"
import { cn } from "@/shared/lib/utils"
import type { FilterSummaryProps } from "./types"

/**
 * The result count and, while a filter narrows the view, a text "Reset". On a phone the count shows only while a
 * filter is on, so the chips keep two lines.
 * @param props The component props.
 * @param props.filtering Whether a filter is on.
 * @param props.shown How many photos are in view.
 * @param props.total How many photos the folder has.
 * @param props.onReset Called by Reset.
 * @returns The summary, at the right of its row.
 */
export const FilterSummary = ({ filtering, shown, total, onReset }: FilterSummaryProps) => {
  const { t } = useTranslation()
  return (
    <span className={cn("ml-auto flex shrink-0 items-center gap-2 pl-2", !filtering && "max-[719px]:hidden")}>
      <span
        className={cn("text-xs text-muted-foreground tabular-nums", !filtering && "max-[719px]:hidden")}
        aria-live="polite"
      >
        {t("filter.count", { shown, total })}
      </span>
      {filtering && (
        <Button variant="text" size="small" onClick={onReset}>
          {t("filter.reset")}
        </Button>
      )}
    </span>
  )
}
