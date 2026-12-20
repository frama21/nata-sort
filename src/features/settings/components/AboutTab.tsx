import { useTranslation } from "react-i18next"
import { Download, Workflow } from "lucide-react"

import { DB_VERSION } from "@/core/db"
import { Button } from "@/shared/components/ui/button"
import { GithubLink } from "@/shared/components/ui/github-link"
import { appConfig } from "@/shared/lib/app-config"
import { promptInstall, usePwaStore } from "@/shared/stores/pwa.store"
import { useProjectStore } from "@/shared/stores/project.store"
import { addStatus } from "@/shared/stores/status.store"
import { useSettingsDialog } from "@/shared/stores/settings-dialog.store"
import { ABOUT_TOPICS } from "../constants"
import { AboutRow } from "./AboutRow"

/**
 * About, laid out as RONA's (design-system SettingsDialog, 2026-12-14): app, project, privacy and the actions (Suite
 * workflow, Install app, GitHub) as groups split by a line; then NATA's help topics.
 * @returns The tab's content.
 */
export const AboutTab = () => {
  const { t } = useTranslation()
  const projectName = useProjectStore(s => s.name)
  const canInstall = usePwaStore(s => s.installEvent !== null)
  const installed = usePwaStore(s => s.installed)

  return (
    <div className="grid gap-4">
      <div className="border-b border-border pb-4">
        <AboutRow label={t("settings.aboutApp")}>{appConfig.name}</AboutRow>
        <AboutRow label={t("settings.aboutVersion")}>{appConfig.version}</AboutRow>
        <AboutRow label={t("settings.aboutDatabase")}>{DB_VERSION}</AboutRow>
      </div>
      <div className="border-b border-border pb-4">
        <AboutRow label={t("settings.aboutProject")}>{projectName ?? t("settings.aboutNoProject")}</AboutRow>
      </div>
      <div className="grid gap-1 border-b border-border pb-4">
        <p className="text-sm">{t("settings.aboutSummary")}</p>
        <p className="text-sm text-muted-foreground">{t("settings.aboutPrivacy")}</p>
      </div>
      <div className="flex flex-wrap gap-2 border-b border-border pb-4">
        <Button
          variant="outlined"
          size="small"
          prependIcon={<Workflow aria-hidden />}
          onClick={() => useSettingsDialog.getState().setSuiteOpen(true)}
        >
          {t("settings.menuSuite")}
        </Button>
        {/* Install: the button only, until NATA is installed. Without the browser's install offer (not yet given, or
            not supported) it says where the browser's own install option is. */}
        {!installed && (
          <Button
            variant="outlined"
            size="small"
            prependIcon={<Download aria-hidden />}
            onClick={() =>
              canInstall
                ? void promptInstall()
                : addStatus({ type: "info", message: t("pwa.installHint"), icon: "folder" })
            }
          >
            {t("pwa.installTitle")}
          </Button>
        )}
        <GithubLink variant="outlined" />
      </div>
      {ABOUT_TOPICS.map(topic => (
        <section key={topic} className="grid gap-1">
          <h3 className="text-sm font-semibold">{t(`help.${topic}.title`)}</h3>
          <p className="text-sm text-muted-foreground">{t(`help.${topic}.body`)}</p>
        </section>
      ))}
    </div>
  )
}
