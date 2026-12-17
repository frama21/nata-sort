import { render, screen, within } from "@testing-library/react"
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

  it("has five stars: tap n for n or more stars, the same star again clears", async () => {
    const onChange = setup()
    expect(screen.getAllByRole("radio", { name: /stars$/ })).toHaveLength(5)
    await userEvent.click(screen.getByRole("radio", { name: "3+ stars" }))
    expect(onChange).toHaveBeenCalledWith({ ...NO_FILTER, rating: 3 })
    await userEvent.click(screen.getByRole("radio", { name: "5 stars" }))
    expect(onChange).toHaveBeenLastCalledWith({ ...NO_FILTER, rating: 5 })
  })

  it("marks the active rating: the stars up to it are filled and only it is checked", async () => {
    const onChange = setup({ ...NO_FILTER, rating: 3 })
    expect(screen.getByRole("radio", { name: "3+ stars" })).toHaveAttribute("aria-checked", "true")
    expect(screen.getByRole("radio", { name: "4+ stars" })).toHaveAttribute("aria-checked", "false")
    const filled = (name: string) =>
      screen.getByRole("radio", { name }).querySelector("svg")!.classList.contains("fill-current")
    expect(filled("2+ stars")).toBe(true)
    expect(filled("3+ stars")).toBe(true)
    expect(filled("4+ stars")).toBe(false)
    await userEvent.click(screen.getByRole("radio", { name: "3+ stars" }))
    expect(onChange).toHaveBeenCalledWith({ ...NO_FILTER, rating: 0 })
  })

  it("has Picked, No flag and Rejected as icons, left to right, as in the catalog panel; the active one again shows all", async () => {
    const onChange = setup()
    const names = [...screen.getByRole("radiogroup", { name: "Flag" }).querySelectorAll("[role=radio]")].map(r =>
      r.getAttribute("aria-label")
    )
    expect(names).toEqual(["Picked", "No flag", "Rejected"])
    await userEvent.click(screen.getByRole("radio", { name: "Picked" }))
    expect(onChange).toHaveBeenLastCalledWith({ ...NO_FILTER, flag: "pick" })
    await userEvent.click(screen.getByRole("radio", { name: "Rejected" }))
    expect(onChange).toHaveBeenLastCalledWith({ ...NO_FILTER, flag: "reject" })
    await userEvent.click(screen.getByRole("radio", { name: "No flag" }))
    expect(onChange).toHaveBeenLastCalledWith({ ...NO_FILTER, flag: "none" })
  })

  it("marks the active flag, and clears it when tapped again", async () => {
    const onChange = setup({ ...NO_FILTER, flag: "reject" })
    expect(screen.getByRole("radio", { name: "Rejected" })).toHaveAttribute("aria-checked", "true")
    expect(screen.getByRole("radio", { name: "Picked" })).toHaveAttribute("aria-checked", "false")
    await userEvent.click(screen.getByRole("radio", { name: "Rejected" }))
    expect(onChange).toHaveBeenCalledWith(NO_FILTER)
  })

  it("lets several labels be chosen, each circle toggling", async () => {
    const onChange = setup({ ...NO_FILTER, labels: ["red"] })
    await userEvent.click(screen.getByRole("radio", { name: "Green" }))
    expect(onChange).toHaveBeenCalledWith({ ...NO_FILTER, labels: ["red", "green"] })
    await userEvent.click(screen.getByRole("radio", { name: "Red" }))
    expect(onChange).toHaveBeenLastCalledWith(NO_FILTER)
  })

  it("has a Custom circle after the five presets, for any hex label", async () => {
    const onChange = setup()
    const group = screen.getByRole("group", { name: "Label" })
    const names = [...group.querySelectorAll("[role=radio]")].map(r => r.getAttribute("aria-label"))
    expect(names).toEqual(["Red", "Yellow", "Green", "Blue", "Purple", "Custom"])
    await userEvent.click(screen.getByRole("radio", { name: "Custom" }))
    expect(onChange).toHaveBeenCalledWith({ ...NO_FILTER, labels: ["custom"] })
  })

  it("names its three groups", () => {
    setup()
    expect(screen.getByRole("radiogroup", { name: "Rating" })).toBeInTheDocument()
    expect(screen.getByRole("group", { name: "Label" })).toBeInTheDocument()
    expect(screen.getByRole("radiogroup", { name: "Flag" })).toBeInTheDocument()
  })

  it("compact folds every filter behind one Filter dropdown button that counts what is on", async () => {
    const onChange = vi.fn()
    render(
      <FilterBar
        compact
        filter={{ ...NO_FILTER, rating: 3, unsorted: true }}
        onChange={onChange}
        shown={5}
        total={24}
      />
    )
    const bar = screen.getByRole("toolbar", { name: "Filter" })
    expect(screen.queryByRole("radio")).toBeNull()
    const trigger = within(bar).getByRole("button", { name: "Filter" })
    expect(trigger).toHaveTextContent("2")
    await userEvent.click(trigger)
    expect(screen.getAllByRole("radio", { name: /stars$/ })).toHaveLength(5)
    await userEvent.click(screen.getByRole("radio", { name: "5 stars" }))
    expect(onChange).toHaveBeenCalledWith({ ...NO_FILTER, rating: 5, unsorted: true })
  })

  it("compact shows no count on the dropdown button while no filter is on", () => {
    render(<FilterBar compact filter={NO_FILTER} onChange={vi.fn()} shown={24} total={24} />)
    expect(screen.getByRole("button", { name: "Filter" })).toHaveTextContent(/^Filter$/)
  })
})
