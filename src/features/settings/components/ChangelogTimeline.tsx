import { useMemo, useRef } from "react"
import { useTranslation } from "react-i18next"
import { useVirtualizer } from "@tanstack/react-virtual"

import changelogMarkdown from "../../../../CHANGELOG.md?raw"
import { ROW_ESTIMATE } from "../constants"
import { parseChangelog, toChangelogRows } from "../helpers"
import { TimelineRow } from "./TimelineRow"

/**
 * Release history as a vertical timeline, virtualized: only the rows in view are mounted.
 * @returns The timeline.
 */
export const ChangelogTimeline = () => {
  const { t } = useTranslation()
  const scrollRef = useRef<HTMLElement>(null)
  const rows = useMemo(() => toChangelogRows(parseChangelog(changelogMarkdown)), [])
  // oxlint-disable-next-line react/incompatible-library -- the virtualizer is read inline each render, never memoized
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: i => ROW_ESTIMATE[rows[i].kind],
    overscan: 8
  })

  return (
    <section
      ref={scrollRef}
      tabIndex={0} // NOSONAR: a scrollable region must be focusable so the keyboard can scroll it
      aria-label={t("changelog.aria")}
      className="h-full overflow-y-auto overscroll-contain rounded-md pr-2 [scrollbar-width:thin] [scrollbar-color:var(--border-strong)_transparent]"
    >
      <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map(item => (
          <div
            key={item.key}
            ref={virtualizer.measureElement}
            data-index={item.index}
            className="absolute top-0 left-0 w-full pl-6"
            style={{ transform: `translateY(${item.start}px)` }}
          >
            {/* Each row draws its own slice of the rail, so the line is continuous across virtual rows. */}
            <span aria-hidden className="absolute top-0 bottom-0 left-[5px] w-px bg-border" />
            <TimelineRow row={rows[item.index]} />
          </div>
        ))}
      </div>
    </section>
  )
}
