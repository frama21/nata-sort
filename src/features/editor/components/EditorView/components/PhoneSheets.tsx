import { useTranslation } from "react-i18next"

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog"

import type { PhoneSheetsProps } from "../types"

/**
 * The phone's two sheets: the folders (docked flush on the action bar, not modal) and the photo details.
 * @returns The sheets.
 */
export const PhoneSheets = ({
  foldersOpen,
  onFoldersOpenChange,
  detailsOpen,
  onDetailsOpenChange,
  foldersPanel,
  infoPanel
}: PhoneSheetsProps) => {
  const { t } = useTranslation()
  return (
    <>
      {/* The folder panel docks flush on the action bar (56 px + safe area, which the bar pads) and is
          not modal: the photo stays visible, the bar's buttons work (Sort toggles the panel) and the
          sort keys keep working while it is open (shortcuts only stop for data-modal="true"). */}
      <Dialog modal={false} open={foldersOpen} onOpenChange={onFoldersOpenChange}>
        <DialogContent
          side="dock"
          // As tall as the folders need, up to the dock's usual share of the screen (it scrolls beyond that).
          dialogClassName="bottom-[calc(3.5rem+env(safe-area-inset-bottom))] h-auto max-h-[60dvh] pb-0 [@media(max-height:759px)]:h-auto [@media(max-height:759px)]:max-h-[50dvh]"
          className="content-start gap-0 p-0"
        >
          <DialogHeader className="sr-only">
            <DialogTitle>{t("folder.title")}</DialogTitle>
          </DialogHeader>
          {foldersPanel}
        </DialogContent>
      </Dialog>
      <Dialog open={detailsOpen} onOpenChange={onDetailsOpenChange}>
        <DialogContent side="bottom" className="max-h-[85dvh] content-start gap-0 p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>{t("editor.infoPanel")}</DialogTitle>
          </DialogHeader>
          {infoPanel}
        </DialogContent>
      </Dialog>
    </>
  )
}
