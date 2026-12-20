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
function Dialog({ children, open, defaultOpen, onOpenChange, modal = true }: Readonly<DialogProps>) {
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

/** How far (px) a sheet is pulled down before letting go closes it; a quick flick closes it from less. */
const SWIPE_CLOSE_PX = 96
const SWIPE_FLICK_PX = 24
const SWIPE_FLICK_SPEED = 0.6

/** The panel. Closes on Escape, on a scrim click (modal only), via the close button, or (a sheet) by a swipe down. */
function DialogContent({
  className,
  dialogClassName,
  children,
  side = "center",
  closeButton = true,
  ...props
}: React.ComponentProps<"div"> & {
  side?: keyof typeof DIALOG_SIDES
  /** A visible X at the top right. Leave it off when the dialog has its own Cancel or Close button. */
  closeButton?: boolean
  /** Extra classes for the outer popup (size, position); `className` styles the inner panel. */
  dialogClassName?: string
}) {
  const { t } = useTranslation()
  const { modal } = React.useContext(DialogContext)
  const isSheet = side === "bottom" || side === "dock"
  // A centred dialog is a bottom sheet on a phone (under 640 px): same head, same pull down.
  const phoneSheet = side === "center"
  const popup = React.useRef<HTMLDivElement>(null)
  const closeRef = React.useRef<HTMLButtonElement>(null)
  const drag = React.useRef<{ y: number; at: number; dy: number } | null>(null)

  // A sheet is pulled down by its head (the handle row), like a native bottom sheet: it follows the finger, then
  // either slides out and closes (a long pull or a flick) or springs back.
  const move = (dy: number, animate: boolean) => {
    const el = popup.current
    if (!el) return
    el.style.transition = animate ? "" : "none"
    el.style.transform = dy ? `translateY(${dy}px)` : ""
  }
  const onHeadDown = (e: React.PointerEvent) => {
    if ((e.target as Element).closest("button")) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    drag.current = { y: e.clientY, at: e.timeStamp, dy: 0 }
  }
  const onHeadMove = (e: React.PointerEvent) => {
    if (!drag.current) return
    drag.current.dy = Math.max(0, e.clientY - drag.current.y)
    move(drag.current.dy, false)
  }
  const onHeadUp = (e: React.PointerEvent) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    const speed = d.dy / Math.max(1, e.timeStamp - d.at)
    if (d.dy > SWIPE_CLOSE_PX || (d.dy > SWIPE_FLICK_PX && speed > SWIPE_FLICK_SPEED)) {
      move(popup.current?.offsetHeight || 1000, true)
      setTimeout(() => closeRef.current?.click(), 120)
    } else move(0, true)
  }
  const onHeadCancel = () => {
    drag.current = null
    move(0, true)
  }
  // A sheet has no visible X: it closes by a pull down (or Escape, or the scrim of a modal one). This button stays for
  // screen readers, and is what the pull-down presses to close.
  const sheetClose = (
    <DialogClose ref={closeRef} className="sr-only">
      {t("common.close")}
    </DialogClose>
  )
  const xClose = (
    <WithTooltip label={t("common.close")} kbd="Esc" side="bottom" openOnFocus={false}>
      <DialogClose
        ref={closeRef}
        className="absolute top-3 right-3 grid size-7 place-items-center rounded-md text-muted-foreground transition-colors duration-(--dur-fast) hover:bg-surface-hover hover:text-foreground max-sm:pointer-events-none max-sm:opacity-0 max-sm:focus-visible:opacity-100 pointer-coarse:size-11 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0"
      >
        <XIcon />
        <span className="sr-only">{t("common.close")}</span>
      </DialogClose>
    </WithTooltip>
  )

  return (
    <BaseDialog.Portal>
      {modal && (
        <BaseDialog.Backdrop data-slot="dialog-backdrop" className="fixed inset-0 z-(--z-dialog) bg-scrim" />
      )}
      <BaseDialog.Popup
        ref={popup}
        data-slot="dialog"
        data-side={side}
        data-modal={modal ? "true" : "false"}
        aria-modal={modal}
        className={cn(
          "fixed z-(--z-dialog) overflow-hidden border border-border bg-surface-raised p-0 text-foreground",
          isSheet && "flex flex-col",
          phoneSheet && "max-sm:flex max-sm:max-h-[90dvh] max-sm:flex-col",
          side !== "dock" && "shadow-e2",
          DIALOG_SIDES[side],
          dialogClassName
        )}
      >
        {/* A sheet's head stays put while its content scrolls: one 44 px row (DS phone sheet head) with the handle in
            the middle. Pulling it down closes the sheet. */}
        {(isSheet || phoneSheet) && (
          <div
            data-slot="dialog-sheet-head"
            onPointerDown={onHeadDown}
            onPointerMove={onHeadMove}
            onPointerUp={onHeadUp}
            onPointerCancel={onHeadCancel}
            className={cn(
              "relative flex h-11 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing",
              phoneSheet && "sm:hidden"
            )}
          >
            <span aria-hidden className="h-1 w-9 rounded-full bg-border-strong" />
            {isSheet && sheetClose}
          </div>
        )}
        <div
          data-slot="dialog-content"
          className={cn(
            "relative grid max-h-[inherit] gap-4 p-6",
            isSheet && "min-h-0 flex-1 overflow-y-auto overscroll-contain",
            phoneSheet &&
              "max-sm:min-h-0 max-sm:flex-1 max-sm:overflow-y-auto max-sm:overscroll-contain max-sm:pt-1",
            className
          )}
          {...props}
        >
          {children}
          {/* A centred dialog keeps its X for a mouse (invisible on a phone, where the pull down closes it). With a Cancel or
              Close button of its own, only a hidden button is left for the pull down to press. */}
          {!isSheet &&
            (closeButton ? xClose : <DialogClose ref={closeRef} aria-hidden tabIndex={-1} className="hidden" />)}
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

export { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger }
