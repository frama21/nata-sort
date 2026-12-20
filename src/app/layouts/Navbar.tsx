import { useTranslation } from "react-i18next"
import { Link, NavLink, useLocation } from "react-router"
import { Image as ImageIcon, LayoutGrid, ListFilter } from "lucide-react"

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
import { appConfig } from "@/shared/lib/app-config"
import { GithubLink } from "@/shared/components/ui/github-link"
import { ProjectMenu } from "./ProjectMenu"
import { SettingsDialog } from "@/features/settings"

interface NavbarProps {
  /** Discovered routes that asked for a nav link. */
  navRoutes: FeatureRoute[]
}

/**
 * Top bar: mark + name (a menu with Rename, Switch and Close while a project is open), main views in the centre, then Filter and the
 * Settings/help button, with the file-activity indicator beside them. On the start screen it shrinks to the icon buttons
 * (GitHub, help, settings), with no background or border (design-system Launcher and TopBar).
 */
export const Navbar = ({ navRoutes }: NavbarProps) => {
  const { t } = useTranslation()
  const projectName = useProjectStore(s => s.name)
  const projectOpen = projectName !== null
  const viewMode = useViewMode(s => s.viewMode)
  const setViewMode = useViewMode(s => s.setViewMode)
  const filterOpen = useViewMode(s => s.filterOpen)
  const setFilterOpen = useViewMode(s => s.setFilterOpen)
  const filterCount = useViewMode(s => s.filterCount)
  const { pathname } = useLocation()
  const activity = useActivity()
  // The start screen is the sorter route ("/") with no project open; a project URL that is still reopening
  // (or waiting for the resume click) looks the same.
  const minimal = !projectOpen && (pathname === "/" || pathname.startsWith("/project/"))
  const links = navRoutes.toSorted((a, b) => (a.nav?.order ?? 0) - (b.nav?.order ?? 0))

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
        ) : projectOpen ? (
          <>
            <h1 className="sr-only">{appConfig.name}</h1>
            <ProjectMenu />
          </>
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

        {/* Right: the activity indicator (below the desktop breakpoint), Filter, Help, Settings. */}
        <div
          className={cn("ml-auto flex min-w-0 items-center justify-end gap-1", projectOpen && "min-[720px]:ml-0")}
        >
          {(projectOpen || isBusy(activity)) && (
            <div className={cn("flex min-w-0", projectOpen && "min-[720px]:hidden")}>
              <ActivityIndicator activity={activity} />
            </div>
          )}
          {/* With a project open the project's name is a menu (rename, switch, close) and Filter is its own
              button, in the grid and the single view alike. */}
          {projectOpen && (
            <Button
              variant="text"
              size="small"
              icon
              label={t("filter.aria")}
              data-slot="filter-trigger"
              aria-haspopup="dialog"
              aria-expanded={filterOpen}
              aria-pressed={filterCount > 0}
              className={cn(filterCount > 0 && "text-accent-strong")}
              onClick={() => setFilterOpen(!filterOpen)}
            >
              <ListFilter />
              {/* A dot while a filter is on (design-system/components/TopBar, `.cs-btn-badge`): the state at a glance. */}
              {filterCount > 0 && (
                <span
                  aria-hidden
                  data-slot="filter-dot"
                  className="pointer-events-none absolute top-1 right-1 size-[7px] rounded-full bg-accent-strong ring-2 ring-surface"
                />
              )}
            </Button>
          )}
          {/* GitHub: the start screen only, before Help, on desktop and phone (design-system TopBar, 2026-12-14). */}
          {minimal && <GithubLink variant="text" />}
          <SettingsDialog />
        </div>
      </div>
    </header>
  )
}
