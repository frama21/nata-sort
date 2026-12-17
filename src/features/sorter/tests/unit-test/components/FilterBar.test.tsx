import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { FilterBar } from "../../../components/FilterBar"
import { NO_FILTER, type CatalogFilter } from "@/core/session"

const setup = (filter: CatalogFilter = NO_FILTER, shown = 240, total = 240) => {
  const onChange = vi.fn()
  render(<FilterBar filter={filter} onChange={onChange} shown={shown} total={total} />)
  return onChange
}

describe("FilterBar", () => {
  it("shows the count, and Reset only while a chip is on", async () => {
    const { rerender } = render(<FilterBar filter={NO_FILTER} onChange={vi.fn()} shown={240} total={240} />)
    expect(screen.getByRole("toolbar", { name: "Filter" })).toHaveTextContent("240 of 240")
    expect(screen.queryByRole("button", { name: "Reset" })).toBeNull()

    const onChange = vi.fn()
    rerender(<FilterBar filter={{ ...NO_FILTER, unsorted: true }} onChange={onChange} shown={12} total={240} />)
    expect(screen.getByRole("toolbar")).toHaveTextContent("12 of 240")
    await userEvent.click(screen.getByRole("button", { name: "Reset" }))
    expect(onChange).toHaveBeenCalledWith(NO_FILTER)
  })

  it("toggles Unsorted", async () => {
    const onChange = setup()
    await userEvent.click(screen.getByRole("button", { name: "Unsorted" }))
    expect(onChange).toHaveBeenCalledWith({ ...NO_FILTER, unsorted: true })
  })

  it("picks a minimum rating from a menu and shows it on the chip", async () => {
    const onChange = setup()
    await userEvent.click(screen.getByRole("button", { name: "Rating" }))
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "3+ stars" }))
    expect(onChange).toHaveBeenCalledWith({ ...NO_FILTER, rating: 3 })
  })

  it("shows the active rating as '★ 3+'", () => {
    setup({ ...NO_FILTER, rating: 3 })
    expect(screen.getByRole("button", { name: "Rating" })).toHaveTextContent("★ 3+")
  })

  it("picks a flag from a menu", async () => {
    const onChange = setup()
    await userEvent.click(screen.getByRole("button", { name: "Flag" }))
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "No flag" }))
    expect(onChange).toHaveBeenCalledWith({ ...NO_FILTER, flag: "none" })
  })

  it("lets several labels be chosen", async () => {
    const onChange = setup({ ...NO_FILTER, labels: ["red"] })
    await userEvent.click(screen.getByRole("button", { name: "Label" }))
    await userEvent.click(await screen.findByRole("radio", { name: "Green" }))
    expect(onChange).toHaveBeenCalledWith({ ...NO_FILTER, labels: ["red", "green"] })
    await userEvent.click(screen.getByRole("radio", { name: "Red" }))
    expect(onChange).toHaveBeenLastCalledWith(NO_FILTER)
  })

  it("has a Custom chip after the five presets, for any hex label", async () => {
    const onChange = setup()
    await userEvent.click(screen.getByRole("button", { name: "Label" }))
    const radios = await screen.findAllByRole("radio")
    expect(radios.map(r => r.getAttribute("aria-label"))).toEqual([
      "Red",
      "Yellow",
      "Green",
      "Blue",
      "Purple",
      "Custom"
    ])
    await userEvent.click(screen.getByRole("radio", { name: "Custom" }))
    expect(onChange).toHaveBeenCalledWith({ ...NO_FILTER, labels: ["custom"] })
  })

  it("shows the Custom chip on the Label chip as a rainbow dot, not a colour", () => {
    setup({ ...NO_FILTER, labels: ["red", "custom"] })
    const chip = screen.getByRole("button", { name: "Label" })
    expect(chip.querySelector('[aria-label="Red, Custom"]')).not.toBeNull()
    const dots = [...chip.querySelectorAll("span[aria-hidden]")] as HTMLElement[]
    expect(dots[0].style.backgroundColor).toBe("var(--label-red)")
    expect(dots[1].className).toContain("swatch-rainbow")
    expect(dots[1].style.backgroundColor).toBe("")
  })
})
