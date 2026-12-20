import { useTranslation } from "react-i18next"

import { cn } from "@/shared/lib/utils"
import { SECTION_TONE } from "../constants"
import { formatChangelogDate } from "../helpers"
import type { TimelineRowProps } from "../types"
import { InlineText } from "./InlineText"

/**
 * One line of the changelog timeline: a release heading, a notice, a section title or a bullet.
 * @param props The component props.
 * @param props.row The row to draw.
 * @returns The row.
 */
export const TimelineRow = ({ row }: TimelineRowProps) => {
  const { t, i18n } = useTranslation()

  if (row.kind === "release") {
    const { version, date } = row.release
    const unreleased = version.toLowerCase() === "unreleased"
    return (
      <div className="flex items-center gap-2 pt-1 pb-2">
        <span
          aria-hidden
          className={cn(
            "absolute top-[15px] left-0 size-[11px] rounded-full border-2 bg-surface-raised",
            unreleased ? "border-accent bg-accent" : "border-border-strong"
          )}
        />
        <h3 className="text-sm font-semibold">{unreleased ? t("changelog.unreleased") : `v${version}`}</h3>
        {date && <span className="text-xs text-muted-foreground">{formatChangelogDate(date, i18n.language)}</span>}
      </div>
    )
  }

  if (row.kind === "note") {
    return (
      <p className="mb-2 rounded-md border border-border bg-surface-hover px-3 py-2 text-xs leading-5 text-muted-foreground">
        <InlineText text={row.text} />
      </p>
    )
  }

  if (row.kind === "section") {
    return (
      <h4
        className={cn(
          "pt-1 pb-1 text-xs font-semibold",
          SECTION_TONE[row.title.toLowerCase()] ?? "text-muted-foreground"
        )}
      >
        {row.title}
      </h4>
    )
  }

  return (
    <div className={cn("flex gap-2 pb-1.5", row.last && "pb-6")}>
      <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-border-strong" />
      <p className="text-[13px] leading-5 text-muted-foreground">
        <InlineText text={row.text} />
      </p>
    </div>
  )
}
