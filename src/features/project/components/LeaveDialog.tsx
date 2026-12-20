import { useTranslation } from "react-i18next"

import { Button } from "@/shared/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog"

import type { LeaveDialogProps } from "../types"

/** Asks before navigating away: directory handles live only in memory, so leaving ends the session. */
export const LeaveDialog = ({ blocker }: LeaveDialogProps) => {
  const { t } = useTranslation()
  return (
    <Dialog
      open={blocker.state === "blocked"}
      onOpenChange={open => !open && blocker.state === "blocked" && blocker.reset()}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("sorter.leaveTitle")}</DialogTitle>
          <DialogDescription>{t("sorter.leaveConfirm")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button onClick={() => blocker.state === "blocked" && blocker.reset()}>{t("sorter.leaveStay")}</Button>
          <Button variant="flat" color="danger" onClick={() => blocker.state === "blocked" && blocker.proceed()}>
            {t("sorter.leaveGo")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
