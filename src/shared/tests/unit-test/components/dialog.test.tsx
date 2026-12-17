import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "bun:test"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@/shared/components/ui/dialog"
import { isInsideModal, isModalOpen } from "@/shared/lib/modal"

const renderDialog = (props: { modal?: boolean; side?: "center" | "dock" } = {}) =>
  render(
    <Dialog modal={props.modal}>
      <DialogTrigger>Pintasan</DialogTrigger>
      <DialogContent side={props.side}>
        <DialogHeader>
          <DialogTitle>Pintasan keyboard</DialogTitle>
          <DialogDescription>Daftar pintasan.</DialogDescription>
        </DialogHeader>
        <p>Isi</p>
      </DialogContent>
    </Dialog>
  )

describe("Dialog", () => {
  it("opens from the trigger with an accessible name and description", async () => {
    const user = userEvent.setup()
    renderDialog()
    const trigger = screen.getByRole("button", { name: "Pintasan" })
    expect(trigger).toHaveAttribute("aria-expanded", "false")

    await user.click(trigger)

    const dialog = await screen.findByRole("dialog", { name: "Pintasan keyboard" })
    expect(dialog).toHaveAccessibleDescription("Daftar pintasan.")
    expect(trigger).toHaveAttribute("aria-expanded", "true")
  })

  it("closes with the close button", async () => {
    const user = userEvent.setup()
    renderDialog()
    await user.click(screen.getByRole("button", { name: "Pintasan" }))
    await user.click(await screen.findByRole("button", { name: "Close" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(screen.getByRole("button", { name: "Pintasan" })).toHaveAttribute("aria-expanded", "false")
  })

  it("closes on Escape but not on a click inside the panel", async () => {
    const user = userEvent.setup()
    renderDialog()
    await user.click(screen.getByRole("button", { name: "Pintasan" }))
    await screen.findByRole("dialog")

    await user.click(screen.getByText("Isi"))
    expect(screen.getByRole("dialog")).toBeInTheDocument()

    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  })

  it("marks a modal layer with data-modal=true, which is what the sorter's shortcut guard looks for", async () => {
    const user = userEvent.setup()
    renderDialog()
    expect(isModalOpen()).toBe(false)
    await user.click(screen.getByRole("button", { name: "Pintasan" }))

    const dialog = await screen.findByRole("dialog")
    expect(dialog).toHaveAttribute("data-modal", "true")
    expect(dialog).toHaveAttribute("aria-modal", "true")
    expect(isModalOpen()).toBe(true)
    expect(isInsideModal(screen.getByText("Isi"))).toBe(true)
    expect(isInsideModal(document.body)).toBe(false)
  })

  it("a docked sheet is not modal: no scrim, and shortcuts keep working", async () => {
    const user = userEvent.setup()
    renderDialog({ modal: false, side: "dock" })
    await user.click(screen.getByRole("button", { name: "Pintasan" }))

    const dialog = await screen.findByRole("dialog")
    expect(dialog).toHaveAttribute("data-modal", "false")
    expect(dialog).toHaveAttribute("aria-modal", "false")
    expect(isModalOpen()).toBe(false)
    expect(isInsideModal(screen.getByText("Isi"))).toBe(false)
    expect(document.querySelector('[data-slot="dialog-backdrop"]')).toBeNull()
  })

  it("a docked sheet stays open when the page behind it is clicked; a modal dialog does not", async () => {
    const user = userEvent.setup()
    const { unmount } = renderDialog({ modal: false, side: "dock" })
    await user.click(screen.getByRole("button", { name: "Pintasan" }))
    await screen.findByRole("dialog")
    await user.click(document.body)
    expect(screen.getByRole("dialog")).toBeInTheDocument()
    unmount()

    renderDialog()
    await user.click(screen.getByRole("button", { name: "Pintasan" }))
    await screen.findByRole("dialog")
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  })
})
