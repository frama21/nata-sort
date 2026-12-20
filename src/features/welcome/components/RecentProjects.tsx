import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { useVirtualizer } from "@tanstack/react-virtual"

import type { RecentProject } from "@/core/recent"

import { ROW_HEIGHT, VISIBLE_ROWS } from "../constants"
import { useRecentProjects } from "../hooks"
import type { RecentProjectsProps } from "../types"
import { RecentRow } from "./RecentRow"
import { RenameProjectDialog } from "./RenameProjectDialog"

/** Recently opened folders on the start screen: name, photo count, last update, and a ⋮ menu (rename, remove). */
export const RecentProjects = ({ disabled, onOpen }: RecentProjectsProps) => {
  const { t } = useTranslation()
  const { projects, rename, remove } = useRecentProjects()
  const [renaming, setRenaming] = useState<RecentProject | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  // oxlint-disable-next-line react/incompatible-library -- the virtualizer is read inline each render, never memoized
  const virtualizer = useVirtualizer({
    count: projects.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 4
  })

  if (projects.length === 0) return null

  const scrolls = projects.length > VISIBLE_ROWS

  return (
    <section data-recent aria-labelledby="recent-projects-title" className="w-full text-left">
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <h2
          id="recent-projects-title"
          className="px-4 pt-3 pb-2 text-[13px] leading-[18px] font-medium text-muted-foreground"
        >
          {t("welcome.recent.title")}
        </h2>
        <div
          ref={scrollRef}
          style={scrolls ? { height: VISIBLE_ROWS * ROW_HEIGHT, overflowY: "auto" } : undefined}
        >
          {scrolls ? (
            <ul
              aria-label={t("welcome.recent.title")}
              className="relative"
              style={{ height: virtualizer.getTotalSize() }}
            >
              {virtualizer.getVirtualItems().map(item => (
                <li
                  key={projects[item.index].id}
                  className="absolute top-0 left-0 w-full"
                  style={{ height: item.size, transform: `translateY(${item.start}px)` }}
                >
                  <RecentRow
                    project={projects[item.index]}
                    disabled={disabled}
                    onOpen={onOpen}
                    onRename={setRenaming}
                    onRemove={remove}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <ul aria-label={t("welcome.recent.title")}>
              {projects.map(project => (
                <li key={project.id}>
                  <RecentRow
                    project={project}
                    disabled={disabled}
                    onOpen={onOpen}
                    onRename={setRenaming}
                    onRemove={remove}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <RenameProjectDialog
        key={renaming?.id ?? ""}
        name={renaming?.name ?? null}
        onRename={name => renaming && void rename(renaming.id, name)}
        onClose={() => setRenaming(null)}
      />
    </section>
  )
}
