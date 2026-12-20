import { ChartColumnDecreasing, CheckCircle2, XCircle } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PanelSection } from "@/shared/components/ui/panel-section"
import { Progress } from "@/shared/components/ui/progress"

import { KeyValue } from "./components"
import type { StatsProps } from "./types"

/**
 * The statistics (design-system/components/PanelSection, "Isi umum"): the sort progress with its label and
 * percentage, then Total, Sorted and Left as key and value rows, with no tiles; the operation tallies (ok, failed) follow as rows.
 * @returns The statistics section.
 */
export const Stats = ({ totalPhotos, sortedCount, stats }: StatsProps) => {
  const { t } = useTranslation()
  const pct = totalPhotos > 0 ? Math.round((sortedCount / totalPhotos) * 100) : 0

  return (
    <PanelSection icon={<ChartColumnDecreasing />} title={t("stats.title")}>
      <div className="flex flex-col gap-3">
        <Progress label={t("progress.sortAria")} value={pct} />
        <div className="flex flex-col gap-1">
          <KeyValue label={t("stats.total")} value={totalPhotos} />
          <KeyValue label={t("stats.sorted")} value={sortedCount} />
          <KeyValue label={t("stats.remaining")} value={totalPhotos - sortedCount} />
          <KeyValue
            label={t("stats.success")}
            value={stats.success}
            icon={<CheckCircle2 aria-hidden className="size-3.5 text-success" />}
          />
          {stats.failed > 0 && (
            <KeyValue
              label={t("stats.failed")}
              value={stats.failed}
              icon={<XCircle aria-hidden className="size-3.5 text-destructive" />}
            />
          )}
        </div>
      </div>
    </PanelSection>
  )
}
