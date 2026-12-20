import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { SuiteWorkflowDialog } from "../../../components/SuiteWorkflowDialog"

describe("SuiteWorkflowDialog", () => {
  it("lists the four steps, marks NATA as 'You are here' and links NATA and RONA only", () => {
    render(<SuiteWorkflowDialog open onOpenChange={() => {}} />)
    const dialog = screen.getByRole("dialog", { name: "Suite workflow" })
    const steps = within(dialog).getAllByRole("listitem")
    expect(steps).toHaveLength(4)
    expect(within(dialog).getAllByText("You are here")).toHaveLength(1)
    expect(within(dialog).getByRole("link", { name: /^NATA/ })).toHaveAttribute("href", "https://nata.frama.my.id")
    expect(within(dialog).getByRole("link", { name: /^RONA/ })).toHaveAttribute("href", "https://rona.frama.my.id")
    expect(within(dialog).queryByRole("link", { name: /^KALA/ })).not.toBeInTheDocument()
    expect(steps[2]).toHaveTextContent(/Coming soon$/)
  })

  it("asks to close from its Close button", async () => {
    const onOpenChange = vi.fn()
    render(<SuiteWorkflowDialog open onOpenChange={onOpenChange} />)
    await userEvent.setup().click(screen.getAllByRole("button", { name: "Close" })[0])
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
