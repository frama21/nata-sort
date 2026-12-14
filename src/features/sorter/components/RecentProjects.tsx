import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { useVirtualizer } from "@tanstack/react-virtual"
import { Folder, PencilLine, Trash2 } from "lucide-react"

import { DropdownMenu } from "@/shared/components/ui/dropdown-menu"

import { useRecentProjects } from "../hooks/useRecentProjects"
import type { RecentProject } from "../services/recent-projects.service"
import { formatRelativeTime } from "../utils/format-time.utils"
import { RenameProjectDialog } from "./RenameProjectDialog"

/** Rows shown at once; a longer list scrolls (and is virtualized) instead of growing the page. */
const VISIBLE_ROWS = 5
const ROW_HEIGHT = 56

interface RecentProjectsProps {
  disabled: boolean
  onOpen: (id: string) => void
}

const Row = ({
  project,
  disabled,
  onOpen,
  onRename,
  onRemove
}: {
  project: RecentProject
  disabled: boolean
  onOpen: (id: string) => void
  onRename: (project: RecentProject) => void
  onRemove: (id: string) => void
}) => {
  const { t, i18n } = useTranslation()
  const updated = formatRelativeTime(project.updatedAt, i18n.language)

  return (
    <div className="flex min-h-14 items-center gap-2 border-t border-border pr-3 transition-colors duration-(--dur-fast) hover:bg-surface-raised active:bg-surface-raised">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onOpen(project.id)}
        title={new Date(project.updatedAt).toLocaleString(i18n.language)}
        className="grid min-w-0 flex-1 grid-cols-[32px_minmax(0,1fr)] items-center gap-3 self-stretch py-2 pl-4 text-left outline-none focus-ring-inset disabled:pointer-events-none disabled:opacity-50"
      >
        <span
          aria-hidden
          className="grid size-8 place-items-center rounded-md bg-surface-hover text-muted-foreground"
        >
          <Folder className="size-4" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{project.name}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {t("welcome.recent.meta", {
              count: project.photoCount,
              n: new Intl.NumberFormat(i18n.language).format(project.photoCount),
              when: updated
            })}
          </span>
        </span>
      </button>
      <DropdownMenu
        label={t("welcome.recent.actions", { name: project.name })}
        items={[
          // Rename above the destructive item (design-system Launcher, 2026-12-14).
          {
            label: t("welcome.recent.rename"),
            icon: <PencilLine />,
            onSelect: () => onRename(project)
          },
          {
            label: t("welcome.recent.remove"),
            icon: <Trash2 />,
            destructive: true,
            onSelect: () => onRemove(project.id)
          }
        ]}
      />
    </div>
  )
}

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
                  <Row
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
                  <Row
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
