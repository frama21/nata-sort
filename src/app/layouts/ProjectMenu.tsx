import { useEffect, useState } from "react"
import { Menu } from "@base-ui/react/menu"
import { ChevronDown, ChevronRight, PencilLine, Repeat, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { listRecentProjects, type RecentProject } from "@/core/project"
import { NataMark } from "@/shared/components/brand/NataMark"
import { cn } from "@/shared/lib/utils"
import { useProjectStore } from "@/shared/stores/project.store"
import { RenameProjectDialog } from "@/features/sorter"

const POPUP =
  "min-w-44 origin-(--transform-origin) rounded-lg border border-border bg-surface-raised p-1 text-foreground shadow-e1 transition-[opacity,scale] duration-(--dur-base) ease-(--ease-out) outline-none data-ending-style:scale-[calc(1-0.05*var(--motion))] data-ending-style:opacity-0 data-starting-style:scale-[calc(1-0.05*var(--motion))] data-starting-style:opacity-0"
const ITEM =
  "flex h-8 cursor-default items-center gap-2 rounded-md px-2 text-sm outline-none select-none data-disabled:opacity-50 data-highlighted:bg-surface-hover pointer-coarse:h-11 [&_svg]:size-4 [&_svg]:shrink-0"
const MAX_SWITCH = 8

/**
 * The phone's top-bar project button (design-system TopBar, 2026-12-18): the mark and the project's name open a menu
 * with Rename project, Switch project (the other recent projects) and Close project. On wider screens the mark is a
 * link to the start screen and "Close project" is its own button, so this is not used there.
 * @returns The menu button and the rename dialog.
 */
export const ProjectMenu = () => {
  const { t } = useTranslation()
  const name = useProjectStore(s => s.name)
  const close = useProjectStore(s => s.close)
  const actions = useProjectStore(s => s.actions)
  const [open, setOpen] = useState(false)
  const [others, setOthers] = useState<RecentProject[]>([])
  const [renaming, setRenaming] = useState(false)

  // The list is read each time the menu opens, so a project opened a moment ago is in it.
  useEffect(() => {
    if (!open) return
    let live = true
    void listRecentProjects().then(
      list => live && setOthers(list.filter(p => p.id !== actions?.id).slice(0, MAX_SWITCH))
    )
    return () => {
      live = false
    }
  }, [open, actions?.id])

  return (
    <>
      <Menu.Root open={open} onOpenChange={setOpen}>
        <Menu.Trigger
          aria-label={t("project.menu")}
          data-slot="project-menu-trigger"
          className="focus-ring flex min-w-0 cursor-pointer items-center gap-2 rounded-md py-1 pr-1 text-left"
        >
          <NataMark className="size-6 shrink-0 text-brand-ink dark:text-brand-paper" />
          <span className="min-w-0 truncate text-sm font-medium">{name}</span>
          <ChevronDown aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner
            side="bottom"
            align="start"
            sideOffset={4}
            collisionPadding={8}
            className="z-(--z-popover)"
          >
            <Menu.Popup aria-label={t("project.menu")} data-slot="project-menu" className={POPUP}>
              <Menu.Item className={ITEM} onClick={() => setRenaming(true)}>
                <PencilLine aria-hidden />
                <span className="flex-1">{t("project.rename")}</span>
              </Menu.Item>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger className={cn(ITEM, "data-popup-open:bg-surface-hover")}>
                  <Repeat aria-hidden />
                  <span className="flex-1">{t("project.switch")}</span>
                  <ChevronRight aria-hidden />
                </Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner
                    side="bottom"
                    align="start"
                    sideOffset={4}
                    collisionPadding={8}
                    className="z-(--z-popover)"
                  >
                    <Menu.Popup aria-label={t("project.switch")} className={cn(POPUP, "max-w-64")}>
                      {others.length === 0 ? (
                        <Menu.Item disabled className={ITEM}>
                          {t("project.switchNone")}
                        </Menu.Item>
                      ) : (
                        others.map(p => (
                          <Menu.Item key={p.id} className={ITEM} onClick={() => actions?.switchTo(p.id)}>
                            <span className="min-w-0 flex-1 truncate">{p.name}</span>
                          </Menu.Item>
                        ))
                      )}
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
              <Menu.Item className={ITEM} onClick={() => close?.()}>
                <X aria-hidden />
                <span className="flex-1">{t("project.close")}</span>
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <RenameProjectDialog
        key={String(renaming)}
        name={renaming ? (name ?? "") : null}
        onRename={next => actions?.rename(next)}
        onClose={() => setRenaming(false)}
      />
    </>
  )
}
