import { lazy, Suspense, useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { Settings } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { keyCombo } from "@/shared/lib/keys"
import { isInsideModal } from "@/shared/lib/modal"
import { useSettingsDialog } from "@/shared/stores/settings-dialog.store"
import { HelpControl } from "./HelpControl"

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
      {/* Two icon buttons, like the suite's top bar: help, then settings. */}
      <HelpControl />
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
