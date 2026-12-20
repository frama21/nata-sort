import type { ReactNode } from "react"
import { Trash2 } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/shared/components/ui/dialog"

/**
 * A confirmation for an action that cannot be undone (design-system/components/ConfirmDialog): the title
 * asks the question naming its object, the text says what happens, and one row of actions follows, cancel
 * (text) on the left and the confirm button on the right. Only here does `danger` fill a button.
 * @param props The component props.
 * @param props.open Whether the dialog is shown.
 * @param props.title The question, naming its object.
 * @param props.confirmLabel The confirm button; says what happens.
 * @param props.cancelLabel The cancel button.
 * @param props.danger A delete: the confirm button is danger-filled with a trash icon.
 * @param props.onConfirm Called when the confirm button is pressed.
 * @param props.onCancel Called when the dialog is cancelled (button, Escape or the close button).
 * @param props.children What happens, including that it cannot be undone.
 * @returns The dialog.
 */
export const ConfirmDialog = ({
  open,
  title,
  confirmLabel,
  cancelLabel,
  danger,
  onConfirm,
  onCancel,
  children
}: {
  open: boolean
  title: string
  confirmLabel: string
  cancelLabel: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
  children?: ReactNode
}) => (
  <Dialog open={open} onOpenChange={next => !next && onCancel()}>
    <DialogContent closeButton={false}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{children}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button variant="text" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button
          variant="flat"
          color={danger ? "danger" : "accent"}
          prependIcon={danger ? <Trash2 /> : undefined}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
)
