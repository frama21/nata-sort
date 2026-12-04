import { useTranslation } from "react-i18next"

import { Progress } from "@/shared/components/ui/progress"

interface ProgressBarProps {
  current: number
  total: number
  sorted: number
}

/**
 * The two bars above the canvas: where you are in the folder and how much is sorted, each with its label and
 * percentage (design-system/components/Progress).
 * @returns The bars.
 */
export const ProgressBar = ({ current, total, sorted }: ProgressBarProps) => {
  const { t } = useTranslation()
  const safeTotal = Math.max(total, 1)

  return (
    <div className="flex w-full flex-row gap-5">
      <Progress
        className="w-full"
        label={t("progress.photo", { current: Math.min(current + 1, total), total })}
        value={((current + 1) / safeTotal) * 100}
      />
      <Progress
        className="w-full"
        label={t("progress.sorted", { count: sorted })}
        value={(sorted / safeTotal) * 100}
      />
    </div>
  )
}
