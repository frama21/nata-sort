import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { MarksBar } from "../../../components/MarksBar"
import { NO_MARKS, type Marks } from "@/core/project"

const setup = (marks: Marks = NO_MARKS, over: Partial<Parameters<typeof MarksBar>[0]> = {}) => {
  const onAction = vi.fn()
  const onReset = vi.fn()
  render(<MarksBar marks={marks} writable onAction={onAction} shown={24} total={24} onReset={onReset} {...over} />)
  return { onAction, onReset }
}

describe("MarksBar", () => {
  it("sets a rating with the stars, each one a radio named with its count", async () => {
    const { onAction } = setup()
    expect(screen.getAllByRole("radio", { name: /star/i })).toHaveLength(5)
    await userEvent.click(screen.getByRole("radio", { name: "3 stars" }))
    expect(onAction).toHaveBeenCalledWith({ kind: "rating", value: 3 })
    await userEvent.click(screen.getByRole("radio", { name: "1 star" }))
    expect(onAction).toHaveBeenLastCalledWith({ kind: "rating", value: 1 })
  })

  it("fills the stars up to the rating and checks only that one", () => {
    setup({ ...NO_MARKS, rating: 2 })
    expect(screen.getByRole("radio", { name: "2 stars" })).toHaveAttribute("aria-checked", "true")
    expect(screen.getByRole("radio", { name: "3 stars" })).toHaveAttribute("aria-checked", "false")
    const filled = (name: string) =>
      screen.getByRole("radio", { name }).querySelector("svg")!.classList.contains("fill-current")
    expect(filled("1 star")).toBe(true)
    expect(filled("3 stars")).toBe(false)
  })

  it("has Picked, No flag and Rejected as the filter and the catalog panel do, and No flag clears the flag", async () => {
    const { onAction } = setup({ ...NO_MARKS, flag: "reject" })
    const names = [...screen.getByRole("radiogroup", { name: "Flag" }).querySelectorAll("[role=radio]")].map(r =>
      r.getAttribute("aria-label")
    )
    expect(names).toEqual(["Picked", "No flag", "Rejected"])
    await userEvent.click(screen.getByRole("radio", { name: "No flag" }))
    expect(onAction).toHaveBeenCalledWith({ kind: "flag", value: "reject" })
  })

  it("does nothing for No flag when there is no flag, and checks it", async () => {
    const { onAction } = setup()
    expect(screen.getByRole("radio", { name: "No flag" })).toHaveAttribute("aria-checked", "true")
    await userEvent.click(screen.getByRole("radio", { name: "No flag" }))
    expect(onAction).not.toHaveBeenCalled()
  })

  it("picks and rejects with two icons, and shows which is on", async () => {
    const { onAction } = setup({ ...NO_MARKS, flag: "pick" })
    expect(screen.getByRole("radio", { name: "Picked" })).toHaveAttribute("aria-checked", "true")
    expect(screen.getByRole("radio", { name: "Rejected" })).toHaveAttribute("aria-checked", "false")
    await userEvent.click(screen.getByRole("radio", { name: "Rejected" }))
    expect(onAction).toHaveBeenCalledWith({ kind: "flag", value: "reject" })
    await userEvent.click(screen.getByRole("radio", { name: "Picked" }))
    expect(onAction).toHaveBeenLastCalledWith({ kind: "flag", value: "pick" })
  })

  it("gives a label with the circles, clears it with No color, and opens a picker for a custom one", async () => {
    const { onAction } = setup({ ...NO_MARKS, colorLabel: "red" })
    await userEvent.click(screen.getByRole("radio", { name: "Green" }))
    expect(onAction).toHaveBeenCalledWith({ kind: "label", value: "green" })
    await userEvent.click(screen.getByRole("radio", { name: "No color" }))
    expect(onAction).toHaveBeenLastCalledWith({ kind: "label", value: "red" })
    await userEvent.click(screen.getByRole("radio", { name: "Red" })) // the current colour again does nothing
    expect(onAction).toHaveBeenCalledTimes(2)
    expect(screen.getByRole("button", { name: "Custom color" })).toBeInTheDocument()
  })

  it("draws the label circles compact, as small as the stars and flags", () => {
    setup()
    const group = screen.getByRole("radio", { name: "No color" }).closest("[role=radiogroup]")!
    expect(group.querySelectorAll("button")).toHaveLength(7)
    for (const b of group.querySelectorAll("button")) expect(b.className).toContain("size-[22px]")
  })

  it("does nothing for No color when there is no label", async () => {
    const { onAction } = setup()
    await userEvent.click(screen.getByRole("radio", { name: "No color" }))
    expect(onAction).not.toHaveBeenCalled()
  })

  it("is dimmed and cannot be used while the catalog is read-only", () => {
    setup(NO_MARKS, { writable: false })
    expect(screen.getByRole("radio", { name: "3 stars" }).closest("[role=radiogroup]")!.className).toContain(
      "pointer-events-none"
    )
    expect(screen.getByRole("radio", { name: "No color" })).toBeDisabled()
  })

  it("shows the count and Reset only while a filter narrows the view", async () => {
    const { onReset } = setup(NO_MARKS, { shown: 3, total: 24 })
    expect(screen.getByRole("toolbar")).toHaveTextContent("3 of 24")
    await userEvent.click(screen.getByRole("button", { name: "Reset" }))
    expect(onReset).toHaveBeenCalled()
  })

  it("has no count or Reset when everything is in view", () => {
    setup()
    expect(screen.queryByRole("button", { name: "Reset" })).toBeNull()
  })
})

describe("MarksBar tooltips", () => {
  const tipOf = async (name: string | RegExp, role = "radio") => {
    const user = userEvent.setup()
    await user.hover(screen.getByRole(role, { name }))
    return waitFor(() => {
      const el = document.querySelector('[data-slot="tooltip"]')
      expect(el).not.toBeNull()
      return el!
    })
  }

  it("shows the same name and shortcut for the flags as the catalog panel", async () => {
    setup()
    expect(await tipOf("Picked")).toHaveTextContent("PickedP")
  })

  it("shows the shortcut on a star", async () => {
    setup()
    expect(await tipOf("3 stars")).toHaveTextContent("3 starsShift 3")
  })

  it("shows the shortcut on a label circle", async () => {
    setup()
    expect(await tipOf("Red")).toHaveTextContent("RedShift 6")
  })
})
