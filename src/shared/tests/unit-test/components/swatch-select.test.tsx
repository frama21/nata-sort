import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { Select } from "@/shared/components/ui/select"
import { SwatchPicker } from "@/shared/components/ui/swatch-picker"
import { SwatchRadio } from "@/shared/components/ui/swatch-radio"

const COLORS = [
  { value: "red", name: "Red", color: "var(--label-red)", kbd: "6" },
  { value: "green", name: "Green", color: "var(--label-green)" },
  { value: "blue", name: "Blue", color: "var(--label-blue)" }
]

describe("SwatchRadio", () => {
  it("is a radio with the colour's name, checked and in the tab order only when chosen", () => {
    const { rerender } = render(<SwatchRadio selected aria-label="Red" />)
    const radio = screen.getByRole("radio", { name: "Red" })
    expect(radio).toHaveAttribute("aria-checked", "true")
    expect(radio).toHaveAttribute("tabindex", "0")

    rerender(<SwatchRadio selected={false} aria-label="Red" size="md" />)
    expect(screen.getByRole("radio", { name: "Red" })).toHaveAttribute("tabindex", "-1")
    expect(screen.getByRole("radio", { name: "Red" }).className).toContain("size-7")
  })

  it("without a name it is a plain button with no tooltip", () => {
    render(<SwatchRadio selected={false} />)
    expect(screen.getByRole("radio")).toBeInTheDocument()
  })
})

describe("SwatchPicker", () => {
  it("is a named radio group with the chosen colour checked", () => {
    render(<SwatchPicker label="Folder colour" colors={COLORS} value="green" onChange={() => {}} />)
    expect(screen.getByRole("radiogroup", { name: "Folder colour" })).toBeInTheDocument()
    expect(screen.getByRole("radio", { name: "Green" })).toHaveAttribute("aria-checked", "true")
    expect(screen.getByRole("radio", { name: "Red" })).toHaveAttribute("aria-checked", "false")
    expect(screen.queryByRole("radio", { name: "No color" })).toBeNull()
    expect(screen.getByRole("radio", { name: "Red" }).getAttribute("style")).toContain("var(--label-red)")
  })

  it("reports the clicked colour, and null for the No color circle", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<SwatchPicker label="Colour" colors={COLORS} value={null} none onChange={onChange} />)
    expect(screen.getByRole("radio", { name: "No color" })).toHaveAttribute("aria-checked", "true")
    await user.click(screen.getByRole("radio", { name: "Blue" }))
    expect(onChange).toHaveBeenLastCalledWith("blue")
    await user.click(screen.getByRole("radio", { name: "No color" }))
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it("moves with the arrow keys, wrapping around, and picks what it lands on", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<SwatchPicker label="Colour" colors={COLORS} value="red" onChange={onChange} />)
    screen.getByRole("radio", { name: "Red" }).focus()
    await user.keyboard("{ArrowRight}")
    expect(onChange).toHaveBeenLastCalledWith("green")
    expect(screen.getByRole("radio", { name: "Green" })).toHaveFocus()
    await user.keyboard("{ArrowLeft}{ArrowLeft}")
    expect(onChange).toHaveBeenLastCalledWith("blue") // wrapped from the first to the last
    await user.keyboard("{ArrowDown}")
    expect(onChange).toHaveBeenLastCalledWith("red")
    await user.keyboard("{ArrowUp}")
    expect(onChange).toHaveBeenLastCalledWith("blue")
  })

  it("leaves other keys alone", async () => {
    const onChange = vi.fn()
    render(<SwatchPicker label="Colour" colors={COLORS} value="red" onChange={onChange} />)
    screen.getByRole("radio", { name: "Red" }).focus()
    await userEvent.keyboard("a")
    expect(onChange).not.toHaveBeenCalled()
  })

  it("when disabled no circle can be chosen", async () => {
    const onChange = vi.fn()
    render(<SwatchPicker label="Colour" colors={COLORS} value="red" none disabled onChange={onChange} />)
    for (const radio of screen.getAllByRole("radio")) expect(radio).toBeDisabled()
    await userEvent.click(screen.getByRole("radio", { name: "Blue" }))
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe("Select", () => {
  const OPTIONS = [
    { value: "a", label: "Alpha" },
    { value: "b", label: "Beta" }
  ]

  it("shows the chosen option's label on a trigger named by its label", () => {
    render(<Select label="Order" value="b" options={OPTIONS} onValueChange={() => {}} className="mine" />)
    const trigger = screen.getByRole("combobox", { name: "Order" })
    expect(trigger).toHaveTextContent("Beta")
    expect(trigger.className).toContain("mine")
  })

  it("opens a listbox and reports the option chosen", async () => {
    const onValueChange = vi.fn()
    render(<Select label="Order" value="a" options={OPTIONS} onValueChange={onValueChange} />)
    const trigger = screen.getByRole("combobox", { name: "Order" })
    fireEvent.pointerDown(trigger)
    fireEvent.click(trigger)
    const beta = await screen.findByRole("option", { name: "Beta" })
    expect(screen.getByRole("option", { name: "Alpha" })).toHaveAttribute("aria-selected", "true")
    fireEvent.pointerDown(beta)
    fireEvent.click(beta)
    expect(onValueChange).toHaveBeenCalledWith("b")
  })
})
