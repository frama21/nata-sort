import { useTranslation } from "react-i18next"
import { CircleHelp, PanelRight } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { DropdownMenu } from "@/shared/components/ui/dropdown-menu"
import { useMediaQuery } from "@/shared/lib/useMediaQuery"
import { useProjectStore } from "@/shared/stores/project.store"
import { KEYBOARD_LAYOUT_QUERY, useSettingsDialog } from "@/shared/stores/settings-dialog.store"
import { useViewMode } from "@/shared/stores/view-mode.store"

/**
 * The top bar's help button (?). Help is a menu only below 1080 px with a project open and a keyboard (Show/Hide
 * details, Keyboard shortcuts); otherwise it opens Settings on Shortcuts directly. The phone layout has no
 * Shortcuts: with a project, Help becomes the Show/Hide details button itself; without one there is no button
 * (design-system TopBar, 2026-12-14).
 * @returns The button or menu, or nothing.
 */
export const HelpControl = () => {
  const { t } = useTranslation()
  const show = useSettingsDialog(s => s.show)
  // Below 1080 px (no fixed right panel) with a project open: details is the help menu's first item (design-system TopBar).
  const projectOpen = useProjectStore(s => s.name !== null)
  const narrow = useMediaQuery("(max-width: 1079px)")
  // The phone layout has no Shortcuts tab (design-system SettingsDialog, 2026-12-14).
  const keyboard = useMediaQuery(KEYBOARD_LAYOUT_QUERY)
  const detailsOpen = useViewMode(s => s.detailsOpen)
  const setDetailsOpen = useViewMode(s => s.setDetailsOpen)

  if (projectOpen && narrow && !keyboard) {
    return (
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
    )
  }
  if (projectOpen && narrow) {
    return (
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
    )
  }
  if (!keyboard) return null
  return (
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
}
