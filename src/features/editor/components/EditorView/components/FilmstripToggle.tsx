import { useTranslation } from "react-i18next"
import { ChevronDown, ChevronUp } from "lucide-react"

import { WithTooltip } from "@/shared/components/ui/tooltip"
import { cn } from "@/shared/lib/utils"

import type { FilmstripToggleProps } from "../types"

/**
 * Phone: a small round button at the right edge of the photo's lower corner hides and shows the strip. It takes no
 * height of its own, so the photo keeps the room a handle row would use.
 * @returns The button.
 */
export const FilmstripToggle = ({ open, zoomed, onToggle }: FilmstripToggleProps) => {
  const { t } = useTranslation()
  return (
    <div className={cn("relative -mx-3 -mt-3 h-0 shrink-0", zoomed && "hidden")}>
      <WithTooltip label={t(open ? "filmstrip.hide" : "filmstrip.show")} side="top" openOnFocus={false}>
        <button
          type="button"
          data-slot="filmstrip-toggle"
          aria-expanded={open}
          aria-label={t(open ? "filmstrip.hide" : "filmstrip.show")}
          onClick={onToggle}
          className="focus-ring absolute right-3 bottom-1 z-10 flex size-7 cursor-pointer items-center justify-center rounded-full border border-border bg-surface-raised text-muted-foreground shadow-e1 active:text-foreground"
        >
          {open ? <ChevronDown aria-hidden className="size-4" /> : <ChevronUp aria-hidden className="size-4" />}
        </button>
      </WithTooltip>
    </div>
  )
}
