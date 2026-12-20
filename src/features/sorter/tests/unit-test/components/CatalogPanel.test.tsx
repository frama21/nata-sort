import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { CatalogPanel } from "../../../components/CatalogPanel"
import { NO_MARKS, type Marks } from "@/core/catalog"

const setup = (marks: Marks = NO_MARKS, writable = true) => {
  const onAction = vi.fn()
  render(<CatalogPanel marks={marks} writable={writable} onAction={onAction} />)
  return { onAction, user: userEvent.setup() }
}

describe("CatalogPanel", () => {
  it("sets a rating", async () => {
    const { onAction, user } = setup()
    await user.click(screen.getByRole("radio", { name: "3 stars" }))
    expect(onAction).toHaveBeenCalledWith({ kind: "rating", value: 3 })
  })

  it("sets a label, and does nothing when the current one is chosen again", async () => {
    const { onAction, user } = setup({ rating: 0, colorLabel: "green", flag: null })
    await user.click(screen.getByRole("radio", { name: "Blue" }))
    expect(onAction).toHaveBeenCalledWith({ kind: "label", value: "blue" })
    onAction.mockClear()
    await user.click(screen.getByRole("radio", { name: "Green" }))
    expect(onAction).not.toHaveBeenCalled()
  })

  it("'No color' clears a label, and does nothing without one", async () => {
    const { onAction, user } = setup({ rating: 0, colorLabel: "red", flag: null })
    await user.click(screen.getByRole("radio", { name: "No color" }))
    expect(onAction).toHaveBeenCalledWith({ kind: "label", value: "red" })
  })

  it("'No color' without a label does nothing", async () => {
    const { onAction, user } = setup()
    await user.click(screen.getByRole("radio", { name: "No color" }))
    expect(onAction).not.toHaveBeenCalled()
  })

  it("flags a photo as picked or rejected", async () => {
    const { onAction, user } = setup()
    await user.click(screen.getByRole("radio", { name: "Picked" }))
    expect(onAction).toHaveBeenLastCalledWith({ kind: "flag", value: "pick" })
    await user.click(screen.getByRole("radio", { name: "Rejected" }))
    expect(onAction).toHaveBeenLastCalledWith({ kind: "flag", value: "reject" })
  })

  it("shows the flag's name and shortcut as a tooltip, and no shortcut for No flag", async () => {
    const { user } = setup()
    const tip = () => document.querySelector('[data-slot="tooltip"]')
    await user.hover(screen.getByRole("radio", { name: "Picked" }))
    await waitFor(() => expect(tip()).toHaveTextContent("PickedP"))
    await user.unhover(screen.getByRole("radio", { name: "Picked" }))
    await user.hover(screen.getByRole("radio", { name: "Rejected" }))
    await waitFor(() => expect(tip()).toHaveTextContent("RejectedX"))
    await user.unhover(screen.getByRole("radio", { name: "Rejected" }))
    await user.hover(screen.getByRole("radio", { name: "No flag" }))
    await waitFor(() => expect(tip()).toHaveTextContent(/^No flag$/))
  })

  it("'None' repeats the current flag to clear it, and the chosen flag itself does nothing", async () => {
    const { onAction, user } = setup({ rating: 0, colorLabel: null, flag: "reject" })
    await user.click(screen.getByRole("radio", { name: "No flag" }))
    expect(onAction).toHaveBeenCalledWith({ kind: "flag", value: "reject" })
    onAction.mockClear()
    await user.click(screen.getByRole("radio", { name: "Rejected" }))
    expect(onAction).not.toHaveBeenCalled()
  })

  it("disables every control while the catalog is read-only", () => {
    setup(NO_MARKS, false)
    // Buttons are `disabled`; the flag options are spans marked `aria-disabled`.
    const radios = screen.getAllByRole("radio")
    expect(radios.map(r => r.hasAttribute("disabled") || r.getAttribute("aria-disabled") === "true")).toEqual(
      radios.map(() => true)
    )
  })

  describe("the custom label", () => {
    const typeHex = async (user: ReturnType<typeof userEvent.setup>, text: string) => {
      const field = await screen.findByRole("textbox", { name: "Hex" })
      await user.clear(field)
      await user.type(field, `${text}{Enter}`)
    }

    it("sets a hex label chosen in the picker", async () => {
      const { onAction, user } = setup()
      await user.click(screen.getByRole("button", { name: "Custom color" }))
      await typeHex(user, "#14b8a6")
      expect(onAction).toHaveBeenCalledWith({ kind: "label", value: "#14b8a6" })
    })

    it("shows a hex label on the custom cell, does nothing for the same one, and 'No color' clears it", async () => {
      const { onAction, user } = setup({ rating: 0, colorLabel: "#14b8a6", flag: null })
      const cell = screen.getByRole("button", { name: "Custom color #14b8a6" })
      expect(cell).toHaveAttribute("data-selected", "true")
      expect(screen.getByRole("radio", { name: "Red" })).toHaveAttribute("aria-checked", "false")
      await user.click(cell)
      await typeHex(user, "#14b8a6")
      expect(onAction).not.toHaveBeenCalled()
      await typeHex(user, "#ff0000")
      expect(onAction).toHaveBeenCalledWith({ kind: "label", value: "#ff0000" })
      await user.keyboard("{Escape}")
      onAction.mockClear()
      await user.click(screen.getByRole("radio", { name: "No color" }))
      expect(onAction).toHaveBeenCalledWith({ kind: "label", value: "#14b8a6" })
    })

    it("is disabled while the catalog is read-only", () => {
      setup(NO_MARKS, false)
      expect(screen.getByRole("button", { name: "Custom color" })).toBeDisabled()
    })
  })
})
