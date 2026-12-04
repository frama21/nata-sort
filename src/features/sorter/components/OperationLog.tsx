import { useTranslation } from "react-i18next"
import { Check, Logs, Scissors, X } from "lucide-react"

import { PanelSection } from "@/shared/components/ui/panel-section"

import { formatRelativeTime } from "../utils/format-time.utils"
import type { SortOperation } from "../types/sorter.types"

interface OperationLogProps {
  operations: SortOperation[]
}

/**
 * The recent log (design-system/components/PanelSection, "Isi umum"): at most three rows divided by lines,
 * each a 16 px icon, a 13 px sentence ("photo.jpg copied to Keep") and the time at the right in 12 px.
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
          {recentOps.map((op, i) => (
            // A batch can log several operations in the same millisecond. The index counts from the
            // start of the log, so a new entry mounts alone instead of re-keying the rest.
            <li
              key={`${op.timestamp}-${operations.length - 1 - i}`}
              className="flex items-center gap-2 border-b border-border py-2 last:border-b-0"
            >
              <span aria-hidden className="grid shrink-0 place-items-center text-muted-foreground [&_svg]:size-4">
                {!op.success ? <X /> : op.mode === "cut" ? <Scissors /> : <Check />}
              </span>
              <p className="min-w-0 flex-1 text-[13px] leading-[18px]">
                <span className="font-medium">{op.photoName}</span>{" "}
                <span className="text-muted-foreground">
                  {op.success
                    ? t(op.mode === "cut" ? "log.movedTo" : "log.copiedTo", { folder: op.folderName })
                    : op.error || t("log.failed")}
                </span>
              </p>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {formatRelativeTime(op.timestamp, i18n.language)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </PanelSection>
  )
}
