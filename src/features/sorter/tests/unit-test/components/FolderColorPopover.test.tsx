import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { waitUntil } from "@/test/wait"
import { FolderColorPopover } from "../../../components/FolderColorPopover"
import { FOLDER_COLORS } from "../../../constants/sorter.constants"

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

  it("shows the eight colours with the current one checked and focuses it", async () => {
    setup()
    const radios = await screen.findAllByRole("radio")
    expect(radios).toHaveLength(8)
    expect(radios.map(r => r.getAttribute("aria-checked"))).toEqual(
      FOLDER_COLORS.map(c => String(c === FOLDER_COLORS[2]))
    )
    expect(screen.getByRole("radiogroup", { name: "Change color" })).toBeInTheDocument()
    expect(radios[2]).toHaveAttribute("aria-label", "Color 3")
  })

  it("picks a colour", async () => {
    const { props, user } = setup()
    await user.click(await screen.findByRole("radio", { name: "Color 5" }))
    expect(props.onPick).toHaveBeenCalledWith(FOLDER_COLORS[4])
  })

  it("moves between the colours with the arrow keys, wrapping around", async () => {
    setup()
    const radios = await screen.findAllByRole("radio")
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
})
