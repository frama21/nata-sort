import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { SegmentedControl } from "@/shared/components/ui/segmented-control"

const options = [
  { value: "copy", label: "Copy" },
  { value: "cut", label: "Cut" }
]

describe("SegmentedControl", () => {
  it("is a named radio group with the current option checked", () => {
    render(<SegmentedControl label="Move mode" value="copy" options={options} onValueChange={() => {}} />)
    expect(screen.getByRole("radiogroup", { name: "Move mode" })).toBeInTheDocument()
    expect(screen.getByRole("radio", { name: "Copy" })).toBeChecked()
    expect(screen.getByRole("radio", { name: "Cut" })).not.toBeChecked()
  })

  it("reports the chosen option on click and with the arrow keys", async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<SegmentedControl label="Move mode" value="copy" options={options} onValueChange={onValueChange} />)

    await user.click(screen.getByRole("radio", { name: "Cut" }))
    expect(onValueChange).toHaveBeenLastCalledWith("cut")

    screen.getByRole("radio", { name: "Copy" }).focus()
    await user.keyboard("{ArrowRight}")
    expect(onValueChange).toHaveBeenLastCalledWith("cut")
  })

  it("shows an option's tooltip with its shortcut, and none for an option without one", async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(
      <SegmentedControl
        label="Move mode"
        value="copy"
        options={[
          { value: "copy", label: "Copy", tooltip: { label: "Copy files", kbd: "C" } },
          { value: "cut", label: "Cut" }
        ]}
        onValueChange={onValueChange}
      />
    )
    await user.hover(screen.getByRole("radio", { name: "Copy" }))
    const tip = await waitFor(() => {
      const el = document.querySelector('[data-slot="tooltip"]')
      expect(el).not.toBeNull()
      return el!
    })
    expect(tip).toHaveTextContent("Copy files")
    expect(tip).toHaveTextContent("C")
    await user.click(screen.getByRole("radio", { name: "Cut" }))
    expect(onValueChange).toHaveBeenLastCalledWith("cut")
  })

  it("with blurOnPointer a pointer choice returns the focus to the page, a keyboard choice keeps it", async () => {
    const user = userEvent.setup()
    render(<SegmentedControl blurOnPointer label="View" value="copy" options={options} onValueChange={() => {}} />)

    await user.click(screen.getByRole("radio", { name: "Cut" }))
    await waitFor(() => expect(screen.getByRole("radio", { name: "Cut" })).not.toHaveFocus())

    screen.getByRole("radio", { name: "Copy" }).focus()
    await user.keyboard("{ArrowRight}")
    expect(screen.getByRole("radio", { name: "Cut" })).toHaveFocus()
  })
})
