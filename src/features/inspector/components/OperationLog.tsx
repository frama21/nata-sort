import { useTranslation } from "react-i18next"
import { Logs } from "lucide-react"

import { PanelSection } from "@/shared/components/ui/panel-section"

import { formatRelativeTime } from "@/shared/lib/format-time"

import { OUTCOMES } from "../constants"
import type { OperationLogProps } from "../types"

const outcomeOf = (op: OperationLogProps["operations"][number]) => {
  if (!op.success) return OUTCOMES.failed
  return op.mode === "cut" ? OUTCOMES.moved : OUTCOMES.copied
}

/**
 * The recent log (design-system/components/PanelSection, "Isi umum"): at most three rows divided by lines,
 * each a 16 px icon, two 13 px lines (the photo's name, and under it "to Keep") and the time at the right in 12 px.
 * @returns The log section.
 */
export const OperationLog = ({ operations }: OperationLogProps) => {
  const { t, i18n } = useTranslation()

  const recentOps = operations.slice(-3).reverse()

  return (
    <PanelSection title={t("log.title")} icon={<Logs />} subtitle={t("log.subtitle")}>
      {recentOps.length === 0 ? (
        <p className="py-3 text-center text-[13px] leading-[18px] text-muted-foreground">{t("log.empty")}</p>
      ) : (
        <ul className="flex flex-col">
          {recentOps.map((op, i) => {
            const outcome = outcomeOf(op)
            return (
              // A batch can log several operations in the same millisecond. The index counts from the
              // start of the log, so a new entry mounts alone instead of re-keying the rest.
              <li
                key={`${op.timestamp}-${operations.length - 1 - i}`}
                className="flex items-center gap-2 border-b border-border py-2 last:border-b-0"
              >
                {/* The icon says what happened (copied, moved, failed); the line under the name only says where to. */}
                <span
                  role="img"
                  aria-label={t(outcome.label)}
                  className="grid shrink-0 place-items-center text-muted-foreground [&_svg]:size-4"
                >
                  <outcome.Icon />
                </span>
                <p className="min-w-0 flex-1 text-[13px] leading-[18px]">
                  <span className="block truncate font-medium">{op.photoName}</span>
                  <span className="block truncate text-muted-foreground">
                    {op.success ? t("log.to", { folder: op.folderName }) : op.error || t("log.failed")}
                  </span>
                </p>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {formatRelativeTime(op.timestamp, i18n.language)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </PanelSection>
  )
}
