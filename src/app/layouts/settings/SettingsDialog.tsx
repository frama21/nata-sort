import { lazy, Suspense, useState } from "react"
import { useTranslation } from "react-i18next"
import { CircleHelp } from "lucide-react"

import { Button } from "@/shared/components/ui/button"

// The Settings dialog (Dialog, Tabs, the appearance controls, the shortcut list) is loaded the first time
// it is opened, so none of that is in the first download. The button stays in the top bar.
const SettingsPanel = lazy(() => import("./SettingsPanel").then(m => ({ default: m.SettingsPanel })))

/**
 * The top bar's help button (?). Opens Settings on the Shortcuts tab.
 * @returns The button and, once it has been opened, the dialog.
 */
export const SettingsDialog = () => {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  // Kept mounted after the first open, so the dialog can play its exit animation.
  const [loaded, setLoaded] = useState(false)

  return (
    <>
      <Button
        variant="text"
        size="small"
        icon
        label={t("settings.trigger")}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setLoaded(true)
          setOpen(true)
        }}
      >
        <CircleHelp />
      </Button>
      {loaded && (
        <Suspense fallback={null}>
          <SettingsPanel open={open} onOpenChange={setOpen} />
        </Suspense>
      )}
    </>
  )
}
