import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "bun:test"

import { ConfirmDialog } from "@/shared/components/ui/confirm-dialog"

const setup = (danger = true) => {
  const onConfirm = vi.fn()
  const onCancel = vi.fn()
  render(
    <ConfirmDialog
      open
      danger={danger}
      title="Delete folder “Trash”?"
      confirmLabel="Delete folder"
      cancelLabel="Keep folder"
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      This can’t be undone.
    </ConfirmDialog>
  )
  return { onConfirm, onCancel }
}

describe("ConfirmDialog", () => {
  it("asks the question, explains it, and confirms or cancels from one row of actions", () => {
    const { onConfirm, onCancel } = setup()
    const dialog = screen.getByRole("dialog", { name: "Delete folder “Trash”?" })
    expect(dialog).toHaveAccessibleDescription("This can’t be undone.")
    const [cancel, confirm] = ["Keep folder", "Delete folder"].map(name => screen.getByRole("button", { name }))
    // One row, cancel on the left and the confirm button on the right.
    expect(cancel.parentElement).toBe(confirm.parentElement)
    expect(cancel.compareDocumentPosition(confirm) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    fireEvent.click(confirm)
    expect(onConfirm).toHaveBeenCalledTimes(1)
    fireEvent.click(cancel)
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it("a delete confirm is danger-coloured with a trash icon", () => {
    setup(true)
    const confirm = screen.getByRole("button", { name: "Delete folder" })
    expect(confirm).toHaveAttribute("data-color", "danger")
    expect(confirm.querySelector("svg")).not.toBeNull()
  })
})
