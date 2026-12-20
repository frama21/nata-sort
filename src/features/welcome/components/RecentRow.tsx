import { useTranslation } from "react-i18next"
import { Folder, PencilLine, Trash2 } from "lucide-react"

import { DropdownMenu } from "@/shared/components/ui/dropdown-menu"
import { formatRelativeTime } from "@/shared/lib/format-time"

import type { RecentRowProps } from "../types"

/** One recent project: the open button and its ⋮ menu (rename, remove). */
export const RecentRow = ({ project, disabled, onOpen, onRename, onRemove }: RecentRowProps) => {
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
