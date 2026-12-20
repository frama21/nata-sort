import { useTranslation } from "react-i18next"

import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/shared/components/ui/dialog"
import { SUITE_STEPS } from "../constants"
import type { SuiteWorkflowDialogProps } from "../types"

/**
 * The help menu's "Suite workflow" dialog (design-system README, "Alur kerja suite"): the four steps of the suite,
 * this app's marked "You are here". Same content in the three apps; a sheet on a phone (Dialog's own behaviour).
 * @param props The component props.
 * @param props.open Whether the dialog is shown.
 * @param props.onOpenChange Called when it opens or closes.
 * @returns The dialog.
 */
export const SuiteWorkflowDialog = ({ open, onOpenChange }: SuiteWorkflowDialogProps) => {
  const { t } = useTranslation()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dialogClassName="sm:max-w-[480px]" closeButton={false}>
        <DialogHeader>
          <DialogTitle>{t("suite.title")}</DialogTitle>
          <DialogDescription>{t("suite.intro")}</DialogDescription>
        </DialogHeader>
        <ol className="grid gap-1">
          {SUITE_STEPS.map(({ name, step, dot, url, soon }, i) => (
            <li key={name} className="flex items-start gap-3 rounded-sm px-3 py-2">
              <span
                aria-hidden
                className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-xs font-medium ${dot}`}
              >
                {i + 1}
              </span>
              <div className="min-w-0 flex-1 text-sm">
                <div className="font-medium">
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-sm underline-offset-2 outline-none hover:underline focus-visible:underline focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {t(name)}
                    </a>
                  ) : (
                    t(name)
                  )}
                </div>
                <div className="text-muted-foreground">{t(step)}</div>
              </div>
              {i === 0 && <Badge tone="accent">{t("suite.here")}</Badge>}
              {soon && <Badge>{t("suite.soon")}</Badge>}
            </li>
          ))}
        </ol>
        <DialogFooter>
          <Button variant="text" onClick={() => onOpenChange(false)}>
            {t("common.close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
