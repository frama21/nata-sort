import { Flag as FlagIcon, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import type { Flag, LabelColor, Rating } from "@/shared/lib/catalog"
import { cn } from "@/shared/lib/utils"

// design-system/components/CatalogMarks and the chips of MediaThumbnail: rating, color label and flag from the
// shared catalog `.creative-suite.json`, the same in the three apps. Empty data shows nothing.

/** Star outline from the design system's icon set. */
const STAR = "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"

const Star = ({ on, className }: { on: boolean; className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={cn(
      "size-3.5 stroke-current stroke-[1.75] [stroke-linejoin:round]",
      on ? "fill-current" : "fill-none",
      className
    )}
  >
    <path d={STAR} />
  </svg>
)

/** The label's dot: 10 px, filled with the `label-*` token. */
export const LabelDot = ({ color }: { color: LabelColor }) => (
  <span
    aria-hidden="true"
    className="size-2.5 shrink-0 rounded-full"
    style={{ backgroundColor: `var(--label-${color})` }}
  />
)

interface CatalogMarksProps {
  rating?: Rating
  label?: LabelColor | null
  flag?: Flag
  /** Stars are buttons (a radiogroup); a click on the current star clears. */
  onRating?: (rating: Rating) => void
  /** Stars cannot be changed (the catalog is read-only). */
  disabled?: boolean
}

/**
 * Rating, label and flag in the info panel. The flag always has an icon and a word.
 * @returns The marks.
 */
export const CatalogMarks = ({ rating = 0, label, flag, onRating, disabled }: CatalogMarksProps) => {
  const { t } = useTranslation()
  const editable = !!onRating
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span
        className="inline-flex gap-0.5"
        role={editable ? "radiogroup" : "img"}
        aria-label={t("catalog.rating", { count: rating })}
      >
        {[1, 2, 3, 4, 5].map(n => {
          const on = n <= rating
          const cls = cn("inline-flex rounded-sm p-0.5", on ? "text-foreground" : "text-subtle")
          return editable ? (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={n === rating}
              aria-label={t(n === 1 ? "catalog.starsOne" : "catalog.stars", { count: n })}
              disabled={disabled}
              onClick={() => onRating(n === rating ? 0 : (n as Rating))}
              className={cn(
                cls,
                "cursor-pointer disabled:cursor-default disabled:opacity-45 pointer-coarse:p-2.5"
              )}
            >
              <Star on={on} />
            </button>
          ) : (
            <span key={n} className={cls}>
              <Star on={on} />
            </span>
          )
        })}
      </span>
      {label && (
        <span
          role="img"
          aria-label={t("catalog.labelValue", { name: t(`catalog.color.${label}`) })}
          className="inline-flex"
        >
          <LabelDot color={label} />
        </span>
      )}
      {flag === "pick" && (
        <span className="inline-flex items-center gap-1 text-xs text-success">
          <FlagIcon className="size-4" aria-hidden="true" />
          {t("catalog.pick")}
        </span>
      )}
      {flag === "reject" && (
        <span className="inline-flex items-center gap-1 text-xs text-destructive">
          <X className="size-4" aria-hidden="true" />
          {t("catalog.reject")}
        </span>
      )}
    </span>
  )
}

/** Chip on a thumbnail: dark and fixed so it reads on any photo (`brand-ink` at 72 %). */
export const ThumbChip = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <span
    className={cn(
      "inline-flex h-5 shrink-0 items-center gap-1 rounded-md bg-brand-ink/72 px-1.5 text-xs text-brand-paper tabular-nums",
      className
    )}
  >
    {children}
  </span>
)

/**
 * The catalog chips on a thumbnail: rating with a star and number, label dot, flag icon.
 * @returns The chips, or nothing when there is no data.
 */
export const ThumbCatalogChips = ({
  rating = 0,
  label,
  flag
}: Pick<CatalogMarksProps, "rating" | "label" | "flag">) => {
  const { t } = useTranslation()
  return (
    <>
      {rating > 0 && (
        <ThumbChip>
          <span
            role="img"
            aria-label={t("catalog.rating", { count: rating })}
            className="inline-flex items-center gap-1"
          >
            <Star on className="size-3" />
            {rating}
          </span>
        </ThumbChip>
      )}
      {label && (
        <ThumbChip>
          <span
            role="img"
            aria-label={t("catalog.labelValue", { name: t(`catalog.color.${label}`) })}
            className="inline-flex"
          >
            <LabelDot color={label} />
          </span>
        </ThumbChip>
      )}
      {flag && (
        <ThumbChip>
          {flag === "pick" ? (
            <FlagIcon className="size-3.5" aria-label={t("catalog.pick")} role="img" />
          ) : (
            <X className="size-3.5" aria-label={t("catalog.reject")} role="img" />
          )}
        </ThumbChip>
      )}
    </>
  )
}
