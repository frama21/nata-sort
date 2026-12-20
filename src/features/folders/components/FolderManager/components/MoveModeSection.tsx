import { Copy, Scissors } from "lucide-react"
import { useTranslation } from "react-i18next"

import { SegmentedControl } from "@/shared/components/ui/segmented-control"

import type { MoveModeSectionProps } from "../types"

/**
 * The copy/cut switch with the hint that explains the chosen mode.
 * @returns The move-mode section.
 */
export const MoveModeSection = ({ moveMode, onMoveModeChange }: MoveModeSectionProps) => {
  const { t } = useTranslation()
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">{t("folder.moveMode")}</p>
      <SegmentedControl
        label={t("folder.moveMode")}
        value={moveMode}
        onValueChange={v => onMoveModeChange(v === "cut" ? "cut" : "copy")}
        className="flex w-full"
        itemClassName="min-w-0 flex-1 py-1.5"
        options={[
          {
            value: "copy",
            label: (
              <>
                <Copy className="size-3.5" />
                {t("folder.copy")}
              </>
            )
          },
          {
            value: "cut",
            label: (
              <>
                <Scissors className="size-3.5" />
                {t("folder.cut")}
              </>
            )
          }
        ]}
      />
      <p className="rounded-md bg-surface-hover px-3 py-2.5 text-xs leading-5 text-muted-foreground">
        {moveMode === "cut" ? t("folder.cutHintPre") : t("folder.copyHintPre")}
        <strong className="font-semibold text-foreground">
          {moveMode === "cut" ? t("folder.cutHintStrong") : t("folder.copyHintStrong")}
        </strong>
        {moveMode === "cut" ? t("folder.cutHintPost") : t("folder.copyHintPost")}
      </p>
    </div>
  )
}
