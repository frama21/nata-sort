import { useTranslation } from "react-i18next"
import { Link, NavLink, useLocation } from "react-router"
import { Image as ImageIcon, LayoutGrid, PanelRight, X } from "lucide-react"

import { NataMark } from "@/shared/components/brand/NataMark"
import { ActivityIndicator } from "@/shared/components/feedback/ActivityIndicator"
import { Button } from "@/shared/components/ui/button"
import { SegmentedControl } from "@/shared/components/ui/segmented-control"
import { isBusy } from "@/shared/lib/activity"
import { useActivity } from "@/shared/lib/useActivity"
import { cn } from "@/shared/lib/utils"
import { useProjectStore } from "@/shared/stores/project.store"
import { useViewMode } from "@/shared/stores/view-mode.store"
import type { FeatureRoute } from "@/shared/types/route.types"
import { appConfig } from "../config"
import { SettingsDialog } from "./settings/SettingsDialog"

interface NavbarProps {
  /** Discovered routes that asked for a nav link. */
  navRoutes: FeatureRoute[]
}

/**
 * Top bar: mark + name, main views in the centre, then Close project (while one is open) and the
 * Settings/help button, with the file-activity indicator beside them. On the start screen it shrinks to the two icon buttons (help, settings), with no
 * background or border (design-system Launcher).
 */
export const Navbar = ({ navRoutes }: NavbarProps) => {
  const { t } = useTranslation()
  const closeProject = useProjectStore(s => s.close)
  const projectName = useProjectStore(s => s.name)
  const projectOpen = projectName !== null
  const viewMode = useViewMode(s => s.viewMode)
  const setViewMode = useViewMode(s => s.setViewMode)
  const setDetailsOpen = useViewMode(s => s.setDetailsOpen)
  const { pathname } = useLocation()
  const activity = useActivity()
  // The start screen is the sorter route ("/") with no project open.
  const minimal = !projectOpen && pathname === "/"
  const links = [...navRoutes].sort((a, b) => (a.nav?.order ?? 0) - (b.nav?.order ?? 0))

  return (
    <header
      className={cn(
        "z-(--z-sticky) shrink-0 border-b pt-[env(safe-area-inset-top)]",
        minimal ? "border-transparent bg-transparent" : "border-border bg-surface"
      )}
    >
      <div className={cn("relative flex h-12 items-center gap-3 px-3", !minimal && "min-[720px]:px-4")}>
        {/* Left: the logo, then the open project's name (design-system/components/TopBar). */}
        {minimal ? (
          <h1 className="sr-only">{appConfig.name}</h1>
        ) : (
          <>
            <Link to="/" className="flex shrink-0 rounded-md" aria-label={appConfig.name}>
              <NataMark className="size-6 text-brand-ink dark:text-brand-paper" />
            </Link>
            <h1 className="sr-only">{appConfig.name}</h1>
            {projectName && <span className="min-w-0 truncate text-sm font-medium">{projectName}</span>}
          </>
        )}

        {/* Centre: the app's one tool, in the space between the project name and the right group (it never
            overlaps either) and hidden on phones (the phone action bar has it). */}
        {projectOpen && (
          <div className="mx-auto hidden items-center px-4 min-[720px]:flex">
            <SegmentedControl
              blurOnPointer
              label={t("editor.viewMode")}
              value={viewMode}
              onValueChange={setViewMode}
              options={[
                {
                  value: "single",
                  label: (
                    <>
                      <ImageIcon aria-hidden className="size-4" />
                      {t("editor.single")}
                    </>
                  )
                },
                {
                  value: "grid",
                  label: (
                    <>
                      <LayoutGrid aria-hidden className="size-4" />
                      {t("editor.grid")}
                    </>
                  )
                }
              ]}
            />
          </div>
        )}
        {!projectOpen && links.length > 1 && !minimal && (
          <nav
            aria-label={t("nav.primary")}
            className="absolute left-1/2 flex -translate-x-1/2 items-center rounded-md border border-border bg-surface p-0.5"
          >
            {links.map(r => (
              <NavLink
                key={r.path}
                to={r.path}
                end
                className={({ isActive }) =>
                  cn(
                    "rounded-md px-3 py-1 text-[13px] font-medium text-muted-foreground transition-[color,background-color] duration-(--dur-fast) ease-(--ease) hover:text-foreground pointer-coarse:py-2.5",
                    isActive && "bg-surface-raised text-foreground"
                  )
                }
              >
                {r.nav ? t(r.nav.label) : null}
              </NavLink>
            ))}
          </nav>
        )}

        {/* Right: the activity indicator and Info (below the desktop breakpoint), Close project, Help, Settings. */}
        <div
          className={cn("ml-auto flex min-w-0 items-center justify-end gap-1", projectOpen && "min-[720px]:ml-0")}
        >
          {(projectOpen || isBusy(activity)) && (
            <div className={cn("flex min-w-0", projectOpen && "min-[720px]:hidden")}>
              <ActivityIndicator activity={activity} />
            </div>
          )}
          {/* Phones: the photo details sheet (design-system TopBar, Info stays in the top bar on a phone). */}
          {projectOpen && (
            <Button
              variant="text"
              size="small"
              icon
              className="min-[720px]:hidden"
              label={t("editor.openInfo")}
              onClick={() => setDetailsOpen(true)}
            >
              <PanelRight />
            </Button>
          )}
          {closeProject && (
            <Button variant="text" size="small" prependIcon={<X />} onClick={closeProject}>
              <span className="max-sm:sr-only">{t("project.close")}</span>
            </Button>
          )}
          <SettingsDialog />
        </div>
      </div>
    </header>
  )
}
