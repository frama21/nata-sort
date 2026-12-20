import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { waitUntil } from "@/test/wait"
import { FolderColorPopover } from "../../../components/FolderManager/components/FolderColorPopover"
import { FOLDER_COLORS } from "@/core/project"

const setup = (open = true, current: string = FOLDER_COLORS[2]) => {
  const props = { onOpenChange: vi.fn(), onPick: vi.fn() }
  render(
    <FolderColorPopover open={open} current={current} {...props}>
      <button type="button">Menu</button>
    </FolderColorPopover>
  )
  return { props, user: userEvent.setup() }
}

describe("FolderColorPopover", () => {
  it("shows only the anchor while closed", () => {
    setup(false)
    expect(screen.getByRole("button", { name: "Menu" })).toBeInTheDocument()
    expect(screen.queryByRole("radiogroup")).toBeNull()
  })

  it("shows the seven presets and the custom cell, with the current preset checked and focused", async () => {
    setup()
    const radios = await screen.findAllByRole("radio")
    expect(radios).toHaveLength(7)
    expect(screen.getByRole("button", { name: "Custom color" })).toBeInTheDocument()
    expect(radios.map(r => r.getAttribute("aria-checked"))).toEqual(
      FOLDER_COLORS.map(c => String(c === FOLDER_COLORS[2]))
    )
    expect(screen.getByRole("radiogroup", { name: "Change color" })).toBeInTheDocument()
    expect(radios[2]).toHaveAttribute("aria-label", "Color 3")
  })

  it("picks a preset and closes", async () => {
    const { props, user } = setup()
    await user.click(await screen.findByRole("radio", { name: "Color 5" }))
    expect(props.onPick).toHaveBeenCalledWith(FOLDER_COLORS[4])
    expect(props.onOpenChange).toHaveBeenCalledWith(false)
  })

  it("moves between the colours with the arrow keys, wrapping around", async () => {
    setup()
    await screen.findAllByRole("radio")
    const radios = [...screen.getByRole("radiogroup").querySelectorAll("button")]
    expect(radios).toHaveLength(8)
    radios[0].focus()
    fireEvent.keyDown(radios[0], { key: "ArrowRight" })
    expect(document.activeElement).toBe(radios[1])
    fireEvent.keyDown(radios[1], { key: "ArrowLeft" })
    expect(document.activeElement).toBe(radios[0])
    fireEvent.keyDown(radios[0], { key: "ArrowLeft" })
    expect(document.activeElement).toBe(radios[7])
    fireEvent.keyDown(radios[7], { key: "ArrowDown" })
    expect(document.activeElement).toBe(radios[3])
    fireEvent.keyDown(radios[3], { key: "ArrowUp" })
    expect(document.activeElement).toBe(radios[7])
    fireEvent.keyDown(radios[7], { key: "a" })
    expect(document.activeElement).toBe(radios[7])
  })

  it("asks to close on Escape", async () => {
    const { props } = setup()
    const radios = await screen.findAllByRole("radio")
    await waitUntil(() => expect(document.activeElement).toBe(radios[2]))
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Change color" }), { key: "Escape" })
    await waitUntil(() => expect(props.onOpenChange).toHaveBeenCalledWith(false))
  })

  describe("the custom colour", () => {
    const area = () => screen.findByRole("slider", { name: "Saturation and brightness" })
    const open = async (current?: string) => {
      const made = setup(true, current)
      await userEvent.click(await screen.findByRole("button", { name: /^Custom color/ }))
      await area()
      return made
    }
    const typeHex = async (text: string) => {
      const field = screen.getByRole("textbox", { name: "Hex" })
      await userEvent.clear(field)
      await userEvent.type(field, `${text}{Enter}`)
    }

    it("replaces the grid with a header and the picker, focused on the area", async () => {
      await open()
      expect(screen.queryByRole("radiogroup")).toBeNull()
      expect(screen.getByRole("button", { name: "Back to palette" })).toBeInTheDocument()
      expect(screen.getByRole("group", { name: "Custom color", hidden: false })).toBeInTheDocument()
      await waitUntil(async () => expect(await area()).toHaveFocus())
    })

    it("saves each commit at once and stays open", async () => {
      const { props } = await open()
      await typeHex("#123456")
      expect(props.onPick).toHaveBeenCalledTimes(1)
      expect(props.onPick).toHaveBeenCalledWith("#123456")
      expect(props.onOpenChange).not.toHaveBeenCalled()
    })

    it("Back keeps the colour, returns to the grid and focuses the custom cell", async () => {
      const { props, user } = await open()
      fireEvent.keyDown(await area(), { key: "ArrowLeft" }) // previewed, not committed
      await user.click(screen.getByRole("button", { name: "Back to palette" }))
      expect(await screen.findByRole("radiogroup", { name: "Change color" })).toBeInTheDocument()
      expect(props.onPick).toHaveBeenCalledTimes(1)
      expect(props.onPick).toHaveBeenCalledWith(expect.stringMatching(/^#[0-9a-f]{6}$/))
      await waitUntil(() => expect(screen.getByRole("button", { name: /^Custom color/ })).toHaveFocus())
    })

    it("the first Escape returns to the grid and keeps what was committed, the second closes", async () => {
      const { props, user } = await open()
      await typeHex("#123456")
      fireEvent.keyDown(await area(), { key: "Escape" })
      expect(props.onPick).toHaveBeenLastCalledWith("#123456")
      expect(await screen.findByRole("radiogroup", { name: "Change color" })).toBeInTheDocument()
      expect(props.onOpenChange).not.toHaveBeenCalled()
      await waitUntil(() => expect(screen.getByRole("button", { name: /^Custom color/ })).toHaveFocus())
      await user.keyboard("{Escape}")
      await waitUntil(() => expect(props.onOpenChange).toHaveBeenCalledWith(false))
    })

    it("Escape with nothing saved returns to the grid without touching the colour", async () => {
      const { props } = await open()
      fireEvent.keyDown(await area(), { key: "Escape" })
      expect(props.onPick).not.toHaveBeenCalled()
      expect(await screen.findByRole("radiogroup")).toBeInTheDocument()
    })

    it("Escape from the Back button also leaves the picker, not the popover", async () => {
      const { props, user } = await open()
      screen.getByRole("button", { name: "Back to palette" }).focus()
      await user.keyboard("{Escape}") // the button's own tooltip, opened by the focus, takes the first one
      if (!screen.queryByRole("radiogroup")) await user.keyboard("{Escape}")
      expect(await screen.findByRole("radiogroup")).toBeInTheDocument()
      expect(props.onOpenChange).not.toHaveBeenCalled()
    })

    it("closing from the picker (an outside click) saves what was previewed and resets to the grid", async () => {
      const { props, user } = await open()
      fireEvent.keyDown(await area(), { key: "ArrowLeft" })
      await user.click(document.body)
      await waitUntil(() => expect(props.onOpenChange).toHaveBeenCalledWith(false))
      expect(props.onPick).toHaveBeenCalledWith(expect.stringMatching(/^#[0-9a-f]{6}$/))
      expect(await screen.findByRole("radiogroup")).toBeInTheDocument()
    })

    it("a hex colour fills the custom cell, selects it, starts the picker there and focuses it", async () => {
      setup(true, "#14b8a6")
      const cell = await screen.findByRole("button", { name: "Custom color #14b8a6" })
      expect(cell).toHaveAttribute("data-selected", "true")
      expect(screen.getAllByRole("radio").every(r => r.getAttribute("aria-checked") === "false")).toBe(true)
      await waitUntil(() => expect(cell).toHaveFocus())
      await userEvent.click(cell)
      expect(await screen.findByRole("textbox", { name: "Hex" })).toHaveValue("#14b8a6")
    })

    it("the legacy neutral colour selects nothing", async () => {
      setup(true, "bg-folder-8")
      const radios = await screen.findAllByRole("radio")
      expect(radios.every(r => r.getAttribute("aria-checked") === "false")).toBe(true)
      expect(screen.getByRole("button", { name: "Custom color" })).not.toHaveAttribute("data-selected")
    })
  })
})
