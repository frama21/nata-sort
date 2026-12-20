import { fireEvent, render, screen, waitFor } from "@testing-library/react"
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

const renderDialog = (props: { modal?: boolean; side?: "center" | "dock" | "bottom" } = {}) =>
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

  describe("close button", () => {
    it("is a visible X on a centred dialog, and left out with closeButton={false} (the dialog has its own Cancel)", async () => {
      const user = userEvent.setup()
      render(
        <Dialog>
          <DialogTrigger>Buka</DialogTrigger>
          <DialogContent closeButton={false}>
            <DialogTitle>Judul</DialogTitle>
            <DialogDescription>Isi</DialogDescription>
          </DialogContent>
        </Dialog>
      )
      await user.click(screen.getByRole("button", { name: "Buka" }))
      await screen.findByRole("dialog")
      expect(screen.queryByRole("button", { name: "Close" })).toBeNull()
    })

    it("a centred dialog is pulled down on a phone like a sheet, also without its X", async () => {
      const user = userEvent.setup()
      render(
        <Dialog>
          <DialogTrigger>Buka</DialogTrigger>
          <DialogContent closeButton={false}>
            <DialogTitle>Judul</DialogTitle>
            <DialogDescription>Isi</DialogDescription>
          </DialogContent>
        </Dialog>
      )
      await user.click(screen.getByRole("button", { name: "Buka" }))
      const head = document.querySelector<HTMLElement>("[data-slot=dialog-sheet-head]")!
      expect(head.className).toContain("sm:hidden")
      fireEvent.pointerDown(head, { clientY: 100 })
      fireEvent.pointerMove(head, { clientY: 300 })
      fireEvent.pointerUp(head, { clientY: 300 })
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    }, 40000)

    it("a sheet has no visible X, only a screen-reader close button", async () => {
      renderDialog({ side: "bottom" })
      await userEvent.click(screen.getByRole("button", { name: "Pintasan" }))
      const close = document.querySelector("[data-slot=dialog-close]")!
      expect(close.className).toContain("sr-only")
      expect(close.querySelector("svg")).toBeNull()
    })
  })

  describe("sheet", () => {
    const open = async () => {
      renderDialog({ side: "bottom" })
      await userEvent.click(screen.getByRole("button", { name: "Pintasan" }))
      const head = document.querySelector<HTMLElement>("[data-slot=dialog-sheet-head]")!
      const popup = document.querySelector<HTMLElement>("[data-slot=dialog]")!
      return { head, popup }
    }
    const pull = (head: HTMLElement, from: number, to: number, ms = 400) => {
      fireEvent.pointerDown(head, { clientY: from, timeStamp: 0 })
      fireEvent.pointerMove(head, { clientY: to })
      fireEvent.pointerUp(head, { clientY: to, timeStamp: ms })
    }

    it("keeps its head outside the scrolling content, with the close button in it", async () => {
      const { head } = await open()
      expect(head.querySelector("[data-slot=dialog-close]")).not.toBeNull()
      expect(document.querySelector("[data-slot=dialog-content]")!.className).toContain("overflow-y-auto")
      expect(head.contains(document.querySelector("[data-slot=dialog-content]"))).toBe(false)
    })

    it("follows a pull down and closes after a long pull", async () => {
      const { head, popup } = await open()
      fireEvent.pointerDown(head, { clientY: 100, timeStamp: 0 })
      fireEvent.pointerMove(head, { clientY: 160 })
      expect(popup.style.transform).toBe("translateY(60px)")
      fireEvent.pointerMove(head, { clientY: 40 }) // pulling up never lifts it
      expect(popup.style.transform).toBe("")
      fireEvent.pointerMove(head, { clientY: 260 })
      fireEvent.pointerUp(head, { clientY: 260, timeStamp: 500 })
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    }, 40000)

    it("closes on a short quick flick", async () => {
      const { head } = await open()
      pull(head, 100, 140, 40)
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    }, 40000)

    it("springs back from a short pull and from a cancelled one", async () => {
      const { head, popup } = await open()
      pull(head, 100, 120, 2000)
      expect(popup.style.transform).toBe("")
      fireEvent.pointerDown(head, { clientY: 100, timeStamp: 0 })
      fireEvent.pointerMove(head, { clientY: 150 })
      fireEvent.pointerCancel(head)
      expect(popup.style.transform).toBe("")
      expect(screen.getByRole("dialog")).toBeInTheDocument()
    })

    it("ignores moves without a press, and a press on the close button", async () => {
      const { head, popup } = await open()
      fireEvent.pointerMove(head, { clientY: 300 })
      fireEvent.pointerUp(head, { clientY: 300 })
      fireEvent.pointerDown(head.querySelector("button")!, { clientY: 100 })
      fireEvent.pointerMove(head, { clientY: 300 })
      expect(popup.style.transform).toBe("")
    })
  })
})
