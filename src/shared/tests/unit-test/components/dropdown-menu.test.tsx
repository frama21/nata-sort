import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { DropdownMenu } from "@/shared/components/ui/dropdown-menu"

const renderMenu = (onSelect = vi.fn()) =>
  render(<DropdownMenu label="Actions" items={[{ label: "Remove", destructive: true, onSelect }]} />)

describe("DropdownMenu", () => {
  it("opens from its button and runs the chosen action", async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    renderMenu(onSelect)
    await user.click(screen.getByRole("button", { name: "Actions" }))
    await user.click(await screen.findByRole("menuitem", { name: "Remove" }))
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it("opens without animation from the keyboard, with it from a pointer", async () => {
    const user = userEvent.setup()
    renderMenu()
    const trigger = screen.getByRole("button", { name: "Actions" })
    trigger.focus()
    await user.keyboard("{Enter}")
    expect(await screen.findByRole("menu")).toHaveAttribute("data-keyboard", "true")
    await user.keyboard("{Escape}")
    await user.click(trigger)
    expect(await screen.findByRole("menu")).not.toHaveAttribute("data-keyboard")
  })
})
