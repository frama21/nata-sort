import { fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { FilterPopover, FilterSummary } from "../../../components/FilterBar"
import type { SortFolder } from "@/core/project"
import { NO_FILTER, type CatalogFilter } from "@/core/session"

// The controls live in the top bar's filter menu: open it (with the Filter button it hangs from).
const FOLDERS = [
  { id: "f1", name: "Good", color: "bg-folder-1", shortcut: "1" },
  { id: "f2", name: "Bad", color: "#14b8a6", shortcut: "2" }
] as SortFolder[]

const setup = async (filter: CatalogFilter = NO_FILTER, folders: SortFolder[] = []) => {
  const onChange = vi.fn()
  render(
    <>
      <button data-slot="filter-trigger">Filter</button>
      <FilterPopover open onOpenChange={vi.fn()} filter={filter} onChange={onChange} folders={folders} />
    </>
  )
  await screen.findByRole("dialog", { name: "Filter" })
  return onChange
}

describe("FilterSummary", () => {
  it("shows the count, and Reset only while a filter is on", async () => {
    const onReset = vi.fn()
    const { rerender } = render(<FilterSummary filtering={false} shown={240} total={240} onReset={onReset} />)
    expect(screen.getByText("240 of 240")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Reset" })).toBeNull()
    rerender(<FilterSummary filtering shown={12} total={240} onReset={onReset} />)
    expect(screen.getByText("12 of 240")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Reset" }))
    expect(onReset).toHaveBeenCalledTimes(1)
  })
})

describe("FilterPopover controls", () => {
  it("toggles Unsorted", async () => {
    const onChange = await setup()
    await userEvent.click(screen.getByRole("button", { name: "Unsorted" }))
    expect(onChange).toHaveBeenCalledWith({ ...NO_FILTER, unsorted: true })
  })

  it("has five stars: tap n for n or more stars, the same star again clears", async () => {
    const onChange = await setup()
    expect(screen.getAllByRole("radio", { name: /stars$/ })).toHaveLength(5)
    await userEvent.click(screen.getByRole("radio", { name: "3+ stars" }))
    expect(onChange).toHaveBeenCalledWith({ ...NO_FILTER, rating: 3 })
    await userEvent.click(screen.getByRole("radio", { name: "5 stars" }))
    expect(onChange).toHaveBeenLastCalledWith({ ...NO_FILTER, rating: 5 })
  })

  it("marks the active rating: the stars up to it are filled and only it is checked", async () => {
    const onChange = await setup({ ...NO_FILTER, rating: 3 })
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
    const onChange = await setup()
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
    const onChange = await setup({ ...NO_FILTER, flag: "reject" })
    expect(screen.getByRole("radio", { name: "Rejected" })).toHaveAttribute("aria-checked", "true")
    expect(screen.getByRole("radio", { name: "Picked" })).toHaveAttribute("aria-checked", "false")
    await userEvent.click(screen.getByRole("radio", { name: "Rejected" }))
    expect(onChange).toHaveBeenCalledWith(NO_FILTER)
  })

  it("lets several labels be chosen, each circle toggling", async () => {
    const onChange = await setup({ ...NO_FILTER, labels: ["red"] })
    await userEvent.click(screen.getByRole("radio", { name: "Green" }))
    expect(onChange).toHaveBeenCalledWith({ ...NO_FILTER, labels: ["red", "green"] })
    await userEvent.click(screen.getByRole("radio", { name: "Red" }))
    expect(onChange).toHaveBeenLastCalledWith(NO_FILTER)
  })

  it("has a Custom circle after the five presets, for any hex label", async () => {
    const onChange = await setup()
    const group = screen.getByRole("group", { name: "Label" })
    const names = [...group.querySelectorAll("[role=radio]")].map(r => r.getAttribute("aria-label"))
    expect(names).toEqual(["Red", "Yellow", "Green", "Blue", "Purple", "Custom"])
    await userEvent.click(screen.getByRole("radio", { name: "Custom" }))
    expect(onChange).toHaveBeenCalledWith({ ...NO_FILTER, labels: ["custom"] })
  })

  it("offers the sort folders as chips that toggle, and choosing one turns Unsorted off", async () => {
    const onChange = await setup({ ...NO_FILTER, unsorted: true }, FOLDERS)
    const group = screen.getByRole("group", { name: "Folder" })
    expect([...group.querySelectorAll("button")].map(b => b.textContent)).toEqual(["Good", "Bad"])
    await userEvent.click(within(group).getByRole("button", { name: "Bad" }))
    expect(onChange).toHaveBeenLastCalledWith({ ...NO_FILTER, folders: ["f2"] })
  })

  it("lets several folders be chosen, and a chosen one again clears it; Unsorted clears the folders", async () => {
    const onChange = await setup({ ...NO_FILTER, folders: ["f1"] }, FOLDERS)
    expect(screen.getByRole("button", { name: "Good" })).toHaveAttribute("aria-pressed", "true")
    await userEvent.click(screen.getByRole("button", { name: "Bad" }))
    expect(onChange).toHaveBeenLastCalledWith({ ...NO_FILTER, folders: ["f1", "f2"] })
    await userEvent.click(screen.getByRole("button", { name: "Good" }))
    expect(onChange).toHaveBeenLastCalledWith(NO_FILTER)
    await userEvent.click(screen.getByRole("button", { name: "Unsorted" }))
    expect(onChange).toHaveBeenLastCalledWith({ ...NO_FILTER, unsorted: true })
  })

  it("slides the folder row sideways with the wheel, so many folders never widen the menu", async () => {
    await setup(NO_FILTER, FOLDERS)
    const row = screen.getByRole("group", { name: "Folder" })
    fireEvent.wheel(row, { deltaY: 40 })
    expect(row.scrollLeft).toBe(40)
    fireEvent.wheel(row, { deltaX: 30, deltaY: 5 })
    expect(row.scrollLeft).toBe(40)
  })

  it("has no Folder row while the project has no sort folders", async () => {
    await setup()
    expect(screen.queryByRole("group", { name: "Folder" })).toBeNull()
  })

  it("has a small title, which names the menu, and a caption above each group", async () => {
    await setup(NO_FILTER, FOLDERS)
    const popup = screen.getByRole("dialog", { name: "Filter" })
    const title = within(popup).getByRole("heading", { name: "Filter" })
    expect(popup.getAttribute("aria-labelledby")).toBe(title.id)
    expect(popup.hasAttribute("aria-label")).toBe(false)
    const captions = [...popup.querySelectorAll("span.text-xs[aria-hidden]")].map(c => c.textContent)
    expect(captions).toEqual(["Rating", "Flag", "Label", "Folder"])
  })

  it("has no caption for Folder while there are no folders, and none for the Unsorted chip", async () => {
    await setup()
    const popup = screen.getByRole("dialog", { name: "Filter" })
    expect([...popup.querySelectorAll("span.text-xs[aria-hidden]")].map(c => c.textContent)).toEqual([
      "Rating",
      "Flag",
      "Label"
    ])
  })

  it("names its three groups", async () => {
    await setup()
    expect(screen.getByRole("radiogroup", { name: "Rating" })).toBeInTheDocument()
    expect(screen.getByRole("group", { name: "Label" })).toBeInTheDocument()
    expect(screen.getByRole("radiogroup", { name: "Flag" })).toBeInTheDocument()
  })
})

describe("FilterPopover", () => {
  it("shows the four filters when open and stays open while you choose, closing on an outside press", async () => {
    const onChange = vi.fn()
    const onOpenChange = vi.fn()
    render(
      <>
        <button data-slot="filter-trigger">Filter</button>
        <FilterPopover open onOpenChange={onOpenChange} filter={NO_FILTER} onChange={onChange} folders={[]} />
      </>
    )
    const popup = await screen.findByRole("dialog", { name: "Filter" })
    expect(within(popup).getAllByRole("radio", { name: /stars$/ })).toHaveLength(5)
    await userEvent.click(within(popup).getByRole("radio", { name: "3+ stars" }))
    expect(onChange).toHaveBeenCalledWith({ ...NO_FILTER, rating: 3 })
    expect(onOpenChange).not.toHaveBeenCalled()
    await userEvent.keyboard("{Escape}")
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("does not treat a press on the top bar's Filter button as an outside press", async () => {
    const onOpenChange = vi.fn()
    render(
      <>
        <button data-slot="filter-trigger">Filter</button>
        <FilterPopover open onOpenChange={onOpenChange} filter={NO_FILTER} onChange={vi.fn()} folders={[]} />
      </>
    )
    await screen.findByRole("dialog", { name: "Filter" })
    await userEvent.click(screen.getByRole("button", { name: "Filter" }))
    expect(onOpenChange).not.toHaveBeenCalled()
  })
})
