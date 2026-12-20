import { lazy, Suspense, useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { CircleHelp, PanelRight, Settings } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { DropdownMenu } from "@/shared/components/ui/dropdown-menu"
import { keyCombo } from "@/shared/lib/keys"
import { isInsideModal } from "@/shared/lib/modal"
import { useMediaQuery } from "@/shared/lib/useMediaQuery"
import { useProjectStore } from "@/shared/stores/project.store"
import { KEYBOARD_LAYOUT_QUERY, useSettingsDialog } from "@/shared/stores/settings-dialog.store"
import { useViewMode } from "@/shared/stores/view-mode.store"

// The Settings dialog (Dialog, Tabs, the appearance controls, the shortcut list) is loaded the first time
// it is opened, so none of that is in the first download. The button stays in the top bar.
const SuiteWorkflowDialog = lazy(() =>
  import("@/features/suite-workflow").then(m => ({ default: m.SuiteWorkflowDialog }))
)
const SettingsPanel = lazy(() => import("./SettingsPanel").then(m => ({ default: m.SettingsPanel })))

/**
 * The top bar's help button (?). Below 1080 px with a project open it is a menu (Show/Hide details, Keyboard shortcuts);
 * otherwise it opens Settings on Shortcuts. In the phone layout (no Shortcuts tab) it is the Show/Hide details button
 * with a project, and gone without one. Suite workflow and About live in Settings > About (design-system TopBar).
 * Settings always opens on About; `?` opens Shortcuts and Ctrl/⌘+, opens Settings.
 * @returns The button and, once it has been opened, the dialog.
 */
export const SettingsDialog = () => {
  const { t } = useTranslation()
  const open = useSettingsDialog(s => s.open)
  const show = useSettingsDialog(s => s.show)
  const setOpen = useSettingsDialog(s => s.setOpen)
  // Below 1080 px (no fixed right panel) with a project open: details is the help menu's first item (design-system TopBar).
  const projectOpen = useProjectStore(s => s.name !== null)
  const narrow = useMediaQuery("(max-width: 1079px)")
  // The phone layout has no Shortcuts tab (design-system SettingsDialog, 2026-12-14).
  const keyboard = useMediaQuery(KEYBOARD_LAYOUT_QUERY)
  const detailsOpen = useViewMode(s => s.detailsOpen)
  const setDetailsOpen = useViewMode(s => s.setDetailsOpen)
  // Kept mounted after the first open, so the dialog can play its exit animation.
  const [loaded, setLoaded] = useState(false)
  // Shared with Settings > About, which opens it too.
  const suiteOpen = useSettingsDialog(s => s.suiteOpen)
  const setSuiteOpen = useSettingsDialog(s => s.setSuiteOpen)
  const [suiteLoaded, setSuiteLoaded] = useState(false)
  if (open && !loaded) setLoaded(true)
  if (suiteOpen && !suiteLoaded) setSuiteLoaded(true)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || isInsideModal(e.target as HTMLElement | null)) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return
      const guide = e.key === "?" && !e.ctrlKey && !e.metaKey && !e.altKey
      const settings = (e.ctrlKey || e.metaKey) && !e.altKey && e.key === ","
      if (!guide && !settings) return
      e.preventDefault()
      show(settings ? undefined : "shortcuts")
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [show])

  return (
    <>
      {/* Two icon buttons, like the suite's top bar: help, then settings. Help is a menu only below 1080 px with a
          project open and a keyboard (Show/Hide details, Keyboard shortcuts); otherwise it opens Settings on Shortcuts
          directly. The phone layout has no Shortcuts: with a project, Help becomes the Show/Hide details button
          itself; without one there is no button (design-system TopBar, 2026-12-14). */}
      {projectOpen && narrow && !keyboard ? (
        <Button
          variant="text"
          size="small"
          icon
          label={detailsOpen ? t("editor.closeInfo") : t("editor.openInfo")}
          aria-pressed={detailsOpen}
          onClick={() => setDetailsOpen(!detailsOpen)}
        >
          <CircleHelp />
        </Button>
      ) : projectOpen && narrow ? (
        <DropdownMenu
          label={t("settings.helpTrigger")}
          icon={<CircleHelp aria-hidden />}
          items={[
            {
              label: detailsOpen ? t("editor.closeInfo") : t("editor.openInfo"),
              icon: <PanelRight aria-hidden />,
              onSelect: () => setDetailsOpen(!detailsOpen)
            },
            { label: t("settings.menuShortcuts"), kbd: "?", onSelect: () => show("shortcuts") }
          ]}
        />
      ) : (
        keyboard && (
          <Button
            variant="text"
            size="small"
            icon
            label={t("settings.menuShortcuts")}
            aria-haspopup="dialog"
            onClick={() => show("shortcuts")}
          >
            <CircleHelp />
          </Button>
        )
      )}
      <Button
        variant="text"
        size="small"
        icon
        label={t("settings.trigger")}
        kbd={keyCombo(["Mod", ","])}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => show()}
      >
        <Settings />
      </Button>
      {suiteLoaded && (
        <Suspense fallback={null}>
          <SuiteWorkflowDialog open={suiteOpen} onOpenChange={setSuiteOpen} />
        </Suspense>
      )}
      {loaded && (
        <Suspense fallback={null}>
          <SettingsPanel open={open} onOpenChange={setOpen} />
        </Suspense>
      )}
    </>
  )
}
