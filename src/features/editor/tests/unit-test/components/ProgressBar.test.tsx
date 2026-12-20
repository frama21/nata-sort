import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "bun:test"

import { ProgressBar } from "../../../components/EditorView/components"

describe("ProgressBar", () => {
  it("shows where you are in the folder and how much is sorted", () => {
    render(<ProgressBar current={1} total={4} sorted={1} />)
    expect(screen.getByRole("progressbar", { name: "Photo 2/4" })).toHaveAttribute("aria-valuenow", "50")
    expect(screen.getByRole("progressbar", { name: "1 sorted" })).toHaveAttribute("aria-valuenow", "25")
  })

  it("does not divide by zero for an empty folder", () => {
    render(<ProgressBar current={0} total={0} sorted={0} />)
    expect(screen.getByRole("progressbar", { name: "Photo 0/0" })).toBeInTheDocument()
    expect(screen.getByRole("progressbar", { name: "0 sorted" })).toHaveAttribute("aria-valuenow", "0")
  })
})
