import * as React from "react"
import { Dialog as BaseDialog } from "@base-ui/react/dialog"
import { XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { WithTooltip } from "@/shared/components/ui/tooltip"
import { cn } from "@/shared/lib/utils"

// Built on Base UI's Dialog (design-system/components/Dialog): focus containment, an inert background,
// Escape and scrim clicks to close, and focus return to the opener come from the library; the look
// and the motion (`[data-slot="dialog"]` rules in globals.css) are the suite's.
//
// Every popup carries `data-modal`: "true" for a dialog or sheet that blocks the page, "false" for the
// docked sheet. The sorter's keyboard shortcuts switch off only while a `data-modal="true"` layer is
// open (see `shared/lib/modal.ts`), so sorting keeps working with a docked panel on screen.

interface DialogContextValue {
  /** A modal layer blocks the page behind it; the docked sheet does not. */
  modal: boolean
}

const DialogContext = React.createContext<DialogContextValue>({ modal: true })

interface DialogProps {
  children: React.ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Pass `false` for a docked sheet (see `side="dock"`): no scrim, the page stays usable. */
  modal?: boolean
}

/** Dialog root. Controlled with `open`/`onOpenChange`, or uncontrolled. */
function Dialog({ children, open, defaultOpen, onOpenChange, modal = true }: DialogProps) {
  const context = React.useMemo(() => ({ modal }), [modal])
  return (
    <DialogContext.Provider value={context}>
      <BaseDialog.Root
        open={open}
        defaultOpen={defaultOpen}
        modal={modal}
        // A docked sheet stays put while the user works on the page behind it (tapping the photo or
        // a sort button must not close it); only its own close button does.
        disablePointerDismissal={!modal}
        onOpenChange={next => onOpenChange?.(next)}
      >
        {children}
      </BaseDialog.Root>
    </DialogContext.Provider>
  )
}

/** A button that opens the dialog. Style it like any button (e.g. with `buttonVariants`). */
function DialogTrigger(props: React.ComponentProps<typeof BaseDialog.Trigger>) {
  return <BaseDialog.Trigger data-slot="dialog-trigger" {...props} />
}

/** A button that closes the dialog. */
function DialogClose(props: React.ComponentProps<typeof BaseDialog.Close>) {
  return <BaseDialog.Close data-slot="dialog-close" {...props} />
}

const DIALOG_SIDES = {
  // Centred on a desktop; a bottom sheet on a phone.
  center:
    "top-1/2 left-1/2 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:w-full max-sm:max-w-full max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-xl max-sm:pb-[env(safe-area-inset-bottom)]",
  // Drawer: full width on phones, a 360 px panel once there is room beside the page.
  left: "inset-y-0 left-0 h-dvh max-h-dvh w-full rounded-none border-0 pb-[env(safe-area-inset-bottom)] sm:w-[360px]",
  bottom:
    "inset-x-0 bottom-0 max-h-[85dvh] w-full rounded-t-xl rounded-b-none border-b-0 pb-[env(safe-area-inset-bottom)]",
  // Docked sheet (use with `modal={false}`): a work panel that sticks to the bottom of a phone screen. No
  // shadow: it sits flush on the action bar, and a drop shadow would smear over the bar below it.
  dock: "inset-x-0 bottom-0 h-[40dvh] w-full [@media(max-height:759px)]:h-[35dvh] rounded-t-xl rounded-b-none border-b-0 pb-[env(safe-area-inset-bottom)]"
} as const

/** The panel. Closes on Escape, on a scrim click (modal only), or via the close button. */
function DialogContent({
  className,
  dialogClassName,
  children,
  side = "center",
  ...props
}: React.ComponentProps<"div"> & {
  side?: keyof typeof DIALOG_SIDES
  /** Extra classes for the outer popup (size, position); `className` styles the inner panel. */
  dialogClassName?: string
}) {
  const { t } = useTranslation()
  const { modal } = React.useContext(DialogContext)
  const isSheet = side === "bottom" || side === "dock"

  return (
    <BaseDialog.Portal>
      {modal && (
        <BaseDialog.Backdrop data-slot="dialog-backdrop" className="fixed inset-0 z-(--z-dialog) bg-scrim" />
      )}
      <BaseDialog.Popup
        data-slot="dialog"
        data-side={side}
        data-modal={modal ? "true" : "false"}
        aria-modal={modal}
        className={cn(
          "fixed z-(--z-dialog) overflow-hidden border border-border bg-surface-raised p-0 text-foreground",
          side !== "dock" && "shadow-e2",
          DIALOG_SIDES[side],
          dialogClassName
        )}
      >
        <div
          data-slot="dialog-content"
          className={cn("relative grid max-h-[inherit] gap-4 p-6", className)}
          {...props}
        >
          {/* Sheets get one 44 px head row (DS phone sheet head): the handle in the middle, close on the
              right, so neither pushes the content down nor overlaps the panel's own header. */}
          {isSheet && (
            <div className="flex h-11 shrink-0 items-center justify-center">
              <span aria-hidden className="h-1 w-9 rounded-full bg-border-strong" />
            </div>
          )}
          {children}
          <WithTooltip label={t("common.close")} kbd="Esc" side={isSheet ? "left" : "bottom"} openOnFocus={false}>
            <DialogClose
              className={cn(
                "absolute grid size-7 place-items-center rounded-md text-muted-foreground transition-colors duration-(--dur-fast) hover:bg-surface-hover hover:text-foreground pointer-coarse:size-11 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
                isSheet ? "top-2 right-2 pointer-coarse:top-0 pointer-coarse:right-1" : "top-3 right-3"
              )}
            >
              <XIcon />
              <span className="sr-only">{t("common.close")}</span>
            </DialogClose>
          </WithTooltip>
        </div>
      </BaseDialog.Popup>
    </BaseDialog.Portal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1.5 text-center sm:text-left", className)}
      {...props}
    />
  )
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn("flex flex-row items-center justify-end gap-2", className)}
      {...props}
    />
  )
}

/** The dialog's accessible name. */
function DialogTitle({ className, ...props }: React.ComponentProps<typeof BaseDialog.Title>) {
  return (
    <BaseDialog.Title
      data-slot="dialog-title"
      className={cn("text-lg leading-none font-semibold", className)}
      {...props}
    />
  )
}

/** The dialog's accessible description. */
function DialogDescription({ className, ...props }: React.ComponentProps<typeof BaseDialog.Description>) {
  return (
    <BaseDialog.Description
      data-slot="dialog-description"
      className={cn("text-muted-foreground text-sm", className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
}
