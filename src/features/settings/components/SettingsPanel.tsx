import { lazy, Suspense, useState } from "react"
import { useTranslation } from "react-i18next"

import { ShortcutsList } from "@/features/shortcuts-help"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog"
import { Spinner } from "@/shared/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"
import { useMediaQuery } from "@/shared/lib/useMediaQuery"
import { KEYBOARD_LAYOUT_QUERY, useSettingsDialog, type SettingsTab } from "@/shared/stores/settings-dialog.store"
import { SETTINGS_TABS, TAB_LIST, TAB_PANEL, TAB_TRIGGER } from "../constants"
import type { SettingsPanelProps } from "../types"
import { AboutTab } from "./AboutTab"
import { AppearanceTab } from "./AppearanceTab"
import { ChangelogUnavailable } from "./ChangelogUnavailable"
import { ClaudeCodeTab } from "./ClaudeCodeTab"

// Loaded on first open of the tab: it carries CHANGELOG.md and the virtual-list library.
// A chunk that fails to download degrades to a message here instead of throwing into the route's
// error boundary, which would replace the whole workspace (and close the open project).
const ChangelogTimeline = lazy(() =>
  import("./ChangelogTimeline")
    .then(m => ({ default: m.ChangelogTimeline }))
    .catch(() => ({ default: ChangelogUnavailable }))
)

/**
 * The Settings dialog itself (loaded on first open; see `SettingsDialog`). Tabs: About, Appearance (theme, accent,
 * language, Reduce motion), Shortcuts and MCP (desktop layout only), and the changelog.
 * @param props The component props.
 * @param props.open Whether the dialog is shown.
 * @param props.onOpenChange Called when it opens or closes.
 * @returns The dialog, controlled by `open` and `onOpenChange`.
 */
export const SettingsPanel = ({ open, onOpenChange }: SettingsPanelProps) => {
  const { t } = useTranslation()
  const sideBySide = useMediaQuery("(min-width: 640px)") // the tab list sits beside the content
  // Shortcuts and the AI agent bridge need a computer with a keyboard and a mouse or trackpad: neither tab is offered
  // in the phone layout (design-system SettingsDialog, 2026-12-14); a hidden tab asked for shows About.
  const tabs: readonly SettingsTab[] = useMediaQuery(KEYBOARD_LAYOUT_QUERY)
    ? SETTINGS_TABS
    : SETTINGS_TABS.filter(id => id !== "claude" && id !== "shortcuts")
  const requestedTab = useSettingsDialog(s => s.tab)
  const setRemembered = useSettingsDialog(s => s.setTab)
  const [chosen, setTab] = useState<SettingsTab>(requestedTab) // the panel mounts already open on first use
  const tab = tabs.includes(chosen) ? chosen : "about"
  // Land on the requested tab (About unless the caller asked for another) when the dialog opens.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setTab(requestedTab)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dialogClassName="sm:max-w-[720px]" className="gap-0 p-0">
        <DialogHeader className="px-5 pt-1 pb-4 sm:px-6 sm:py-4">
          <DialogTitle>{t("settings.title")}</DialogTitle>
          <DialogDescription className="sr-only">{t("settings.description")}</DialogDescription>
        </DialogHeader>

        <Tabs
          orientation={sideBySide ? "vertical" : "horizontal"}
          value={tab}
          onValueChange={v => {
            const next = tabs.find(x => x === v) ?? "about"
            setTab(next)
            setRemembered(next)
          }}
          className="min-w-0 gap-0 sm:flex-row"
        >
          <TabsList className={TAB_LIST}>
            {tabs.map(id => (
              <TabsTrigger key={id} value={id} className={TAB_TRIGGER}>
                {t(`settings.tab.${id}`)}
              </TabsTrigger>
            ))}
          </TabsList>

          <div className="h-[min(408px,70dvh)] min-w-0 overflow-hidden sm:flex-1">
            <TabsContent value="shortcuts" className={TAB_PANEL}>
              <ShortcutsList />
            </TabsContent>
            <TabsContent value="appearance" className={TAB_PANEL}>
              <AppearanceTab />
            </TabsContent>
            <TabsContent value="claude" className={TAB_PANEL}>
              <ClaudeCodeTab />
            </TabsContent>
            <TabsContent value="about" className={TAB_PANEL}>
              <AboutTab />
            </TabsContent>
            <TabsContent value="changelog" className="h-full py-5 pr-3 pl-5 sm:py-6 sm:pl-6">
              <Suspense
                fallback={
                  <div className="grid h-full place-items-center">
                    <Spinner />
                  </div>
                }
              >
                <ChangelogTimeline />
              </Suspense>
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
