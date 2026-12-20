import { fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { waitUntil } from "@/test/wait"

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

describe("SwatchPicker compact", () => {
  it("uses 22 px circles with a roomier gap, and the default sizes are unchanged", () => {
    const { rerender } = render(
      <SwatchPicker label="Label" colors={COLORS} value={null} none custom compact onChange={() => {}} />
    )
    const cells = () => [...screen.getByRole("radiogroup", { name: "Label" }).querySelectorAll("button")]
    expect(cells()).toHaveLength(5)
    for (const c of cells()) expect(c.className).toContain("size-[22px]")
    expect(screen.getByRole("radiogroup", { name: "Label" }).className).toContain("gap-2")

    rerender(<SwatchPicker label="Label" colors={COLORS} value={null} none custom onChange={() => {}} />)
    for (const c of cells()) expect(c.className).toContain("size-6")
    expect(screen.getByRole("radiogroup", { name: "Label" }).className).toContain("gap-1")
    expect(cells()[0].className).not.toContain("size-[22px]")
  })
})

describe("SwatchRadio custom cell", () => {
  it("is a button with a plus while empty, and a radio with the look when it is not a trigger", () => {
    const { rerender } = render(<SwatchRadio custom trigger selected={false} aria-label="Custom" />)
    const cell = screen.getByRole("button", { name: "Custom" })
    expect(cell.className).toContain("swatch-rainbow")
    expect(cell).not.toHaveAttribute("data-filled")
    expect(cell).not.toHaveAttribute("data-selected")
    expect(cell.querySelector("svg")).not.toBeNull()

    rerender(<SwatchRadio custom size="sm" selected aria-label="Custom" />)
    const radio = screen.getByRole("radio", { name: "Custom" })
    expect(radio.className).toContain("[--ring-w:3px]")
    expect(radio.querySelector("svg")).toBeNull()
  })

  it("is filled with a canonical hex and marks itself selected, and never paints anything else", () => {
    const { rerender } = render(
      <SwatchRadio custom trigger selected fill="#14b8a6" aria-label="Custom #14b8a6" style={{ opacity: 1 }} />
    )
    const cell = screen.getByRole("button", { name: "Custom #14b8a6" })
    expect(cell).toHaveAttribute("data-filled")
    expect(cell).toHaveAttribute("data-selected", "true")
    expect(cell.style.getPropertyValue("--sw-fill")).toBe("#14b8a6")
    expect(cell.querySelector("svg")).toBeNull()

    rerender(<SwatchRadio custom trigger selected={false} fill={"red;x" as never} aria-label="Custom" />)
    const bad = screen.getByRole("button", { name: "Custom" })
    expect(bad).not.toHaveAttribute("data-filled")
    expect(bad.style.getPropertyValue("--sw-fill")).toBe("")
  })
})

describe("SwatchPicker custom colour", () => {
  const setupCustom = (value: string | null = null) => {
    const onChange = vi.fn()
    const view = render(
      <div>
        <SwatchPicker label="Label" colors={COLORS} value={value} none custom onChange={onChange} />
        <button type="button">outside</button>
      </div>
    )
    return { onChange, view, user: userEvent.setup() }
  }
  const cell = () => screen.getByRole("button", { name: /^Custom color/ })
  const area = () => screen.findByRole("slider", { name: "Saturation and brightness" })
  const typeHex = async (user: ReturnType<typeof userEvent.setup>, text: string) => {
    const field = screen.getByRole("textbox", { name: "Hex" })
    await user.clear(field)
    await user.type(field, `${text}{Enter}`)
  }

  it("has a custom cell last, empty until a hex is chosen, then filled and selected", () => {
    const { view } = setupCustom()
    expect(cell()).toHaveAttribute("aria-label", "Custom color")
    expect(cell()).toHaveAttribute("aria-haspopup", "dialog")
    expect(cell()).toHaveAttribute("aria-expanded", "false")
    expect(cell()).not.toHaveAttribute("data-selected")
    view.rerender(<SwatchPicker label="Label" colors={COLORS} value="#14b8a6" custom onChange={() => {}} />)
    expect(cell()).toHaveAttribute("aria-label", "Custom color #14b8a6")
    expect(cell()).toHaveAttribute("data-selected", "true")
    expect(screen.getByRole("radio", { name: "Red" })).toHaveAttribute("aria-checked", "false")
  })

  it("opens the picker on the area, and saves what is committed", async () => {
    const { onChange, user } = setupCustom()
    await user.click(cell())
    await waitUntil(async () => expect(await area()).toHaveFocus())
    expect(cell()).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByRole("dialog", { name: "Custom color" })).toBeInTheDocument()
    await typeHex(user, "#123456")
    expect(onChange).toHaveBeenCalledWith("#123456")
  })

  it("has a header with a title and Back, as the folder colour popover does", async () => {
    const { user } = setupCustom()
    await user.click(cell())
    const dialog = await screen.findByRole("dialog", { name: "Custom color" })
    expect(within(dialog).getByText("Custom label color")).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Back to palette" })).toBeInTheDocument()
  })

  it("Back closes the picker, keeps a colour that was only previewed and returns focus to the cell", async () => {
    const { onChange, user } = setupCustom()
    await user.click(cell())
    fireEvent.keyDown(await area(), { key: "ArrowLeft" })
    await user.click(screen.getByRole("button", { name: "Back to palette" }))
    await waitUntil(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(expect.stringMatching(/^#[0-9a-f]{6}$/))
    await waitUntil(() => expect(cell()).toHaveFocus())
  })

  it("previews on the cell while dragging, before anything is saved", async () => {
    const { onChange, user } = setupCustom()
    await user.click(cell())
    fireEvent.keyDown(await area(), { key: "ArrowLeft" })
    expect(onChange).not.toHaveBeenCalled()
    expect(cell()).toHaveAttribute("aria-label", expect.stringMatching(/^Custom color #[0-9a-f]{6}$/))
  })

  it("Escape closes and keeps what was committed, and returns focus to the cell", async () => {
    const { onChange, user } = setupCustom("green")
    await user.click(cell())
    await typeHex(user, "#123456")
    expect(onChange).toHaveBeenLastCalledWith("#123456")
    fireEvent.keyDown(await area(), { key: "Escape" })
    expect(onChange).toHaveBeenCalledTimes(1)
    await waitUntil(() => expect(screen.queryByRole("dialog")).toBeNull())
    await waitUntil(() => expect(cell()).toHaveFocus())
  })

  it("Escape with nothing committed changes nothing, and closes", async () => {
    const { onChange, user } = setupCustom()
    await user.click(cell())
    fireEvent.keyDown(await area(), { key: "ArrowLeft" })
    fireEvent.keyDown(await area(), { key: "Escape" })
    await waitUntil(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(onChange).not.toHaveBeenCalled()
  })

  it("Escape elsewhere in the popover closes it", async () => {
    const { user } = setupCustom()
    await user.click(cell())
    await area()
    await user.keyboard("{Escape}")
    await waitUntil(() => expect(screen.queryByRole("dialog")).toBeNull())
  })

  it("saves a colour that was only previewed when an outside click closes it", async () => {
    const { onChange, user } = setupCustom()
    await user.click(cell())
    fireEvent.keyDown(await area(), { key: "ArrowLeft" })
    await user.click(screen.getByRole("button", { name: "outside" }))
    await waitUntil(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(expect.stringMatching(/^#[0-9a-f]{6}$/))
  })

  it("a second click on the cell closes the picker", async () => {
    const { user } = setupCustom()
    await user.click(cell())
    await area()
    await user.click(cell())
    await waitUntil(() => expect(screen.queryByRole("dialog")).toBeNull())
  })

  it("the arrow keys visit the custom cell without opening it, and wrap to the first", async () => {
    const { onChange, user } = setupCustom("red")
    screen.getByRole("radio", { name: "Blue" }).focus()
    await user.keyboard("{ArrowRight}")
    expect(cell()).toHaveFocus()
    expect(screen.queryByRole("dialog")).toBeNull()
    onChange.mockClear()
    await user.keyboard("{ArrowRight}")
    expect(screen.getByRole("radio", { name: "No color" })).toHaveFocus()
    expect(onChange).toHaveBeenCalledWith(null)
  })

  it("keys inside the picker do not move the group", async () => {
    const { onChange, user } = setupCustom("red")
    await user.click(cell())
    const slider = await area()
    onChange.mockClear()
    fireEvent.keyDown(slider, { key: "ArrowRight" })
    expect(onChange).not.toHaveBeenCalled()
  })

  it("is disabled with the rest", () => {
    render(<SwatchPicker label="Label" colors={COLORS} value={null} custom disabled onChange={() => {}} />)
    expect(screen.getByRole("button", { name: "Custom color" })).toBeDisabled()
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
