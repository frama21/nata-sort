import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Workflow } from "lucide-react"

import { DB_VERSION } from "@/features/sorter"
import { Button } from "@/shared/components/ui/button"
import { promptInstall, usePwaStore } from "@/shared/stores/pwa.store"
import { useProjectStore } from "@/shared/stores/project.store"
import { useSettingsDialog } from "@/shared/stores/settings-dialog.store"
import { appConfig } from "../../config"

const ABOUT_TOPICS = ["privacy", "browser", "progress", "safety"] as const

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-center justify-between gap-4 py-2.5 text-sm first:pt-0 last:pb-0">
    <span className="text-muted-foreground">{label}</span>
    <span className="min-w-0 truncate text-right">{children}</span>
  </div>
)

/**
 * About, laid out as RONA's (design-system SettingsDialog, 2026-12-14): app, project, privacy and the actions (Suite
 * workflow) as groups split by a line; then NATA's own install prompt and help topics.
 */
export const AboutTab = () => {
  const { t } = useTranslation()
  const projectName = useProjectStore(s => s.name)
  const canInstall = usePwaStore(s => s.installEvent !== null)
  const installed = usePwaStore(s => s.installed)

  return (
    <div className="grid gap-4">
      <div className="border-b border-border pb-4">
        <Row label={t("settings.aboutApp")}>{appConfig.name}</Row>
        <Row label={t("settings.aboutVersion")}>{appConfig.version}</Row>
        <Row label={t("settings.aboutDatabase")}>{DB_VERSION}</Row>
      </div>
      <div className="border-b border-border pb-4">
        <Row label={t("settings.aboutProject")}>{projectName ?? t("settings.aboutNoProject")}</Row>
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
      </div>
      {!installed && (
        <section className="grid justify-items-start gap-2">
          <h3 className="text-sm font-semibold">{t("pwa.installTitle")}</h3>
          <p className="text-sm text-muted-foreground">{t("pwa.installBody")}</p>
          {canInstall ? (
            <Button onClick={promptInstall}>{t("pwa.installButton")}</Button>
          ) : (
            <p className="text-sm text-muted-foreground">{t("pwa.installHint")}</p>
          )}
        </section>
      )}
      {ABOUT_TOPICS.map(topic => (
        <section key={topic} className="grid gap-1">
          <h3 className="text-sm font-semibold">{t(`help.${topic}.title`)}</h3>
          <p className="text-sm text-muted-foreground">{t(`help.${topic}.body`)}</p>
        </section>
      ))}
    </div>
  )
}
