import { useTranslation } from "react-i18next"
import { ChartColumnDecreasing } from "lucide-react"

import { PanelSection } from "@/shared/components/ui/panel-section"
import { Progress } from "@/shared/components/ui/progress"

interface StatsProps {
  totalPhotos: number
  sortedCount: number
}

/** One row of key and value; the value is tabular and sits at the right. */
const KeyValue = ({ label, value }: { label: string; value: number }) => (
  <div className="flex items-baseline justify-between gap-2 text-[13px] leading-[18px]">
    <span className="text-muted-foreground">{label}</span>
    <span className="tabular-nums">{value.toLocaleString()}</span>
  </div>
)

/**
 * The statistics (design-system/components/PanelSection, "Isi umum"): the sort progress with its label and
 * percentage, then Total, Sorted and Left as key and value rows, with no tiles and no extra status line.
 * @returns The statistics section.
 */
export const Stats = ({ totalPhotos, sortedCount }: StatsProps) => {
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
        </div>
      </div>
    </PanelSection>
  )
}
