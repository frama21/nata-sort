import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "bun:test"

import { Stats } from "../../../components/Stats"

describe("Stats", () => {
  it("shows the sort progress and the total, sorted, left and ok rows", () => {
    render(<Stats totalPhotos={1200} sortedCount={300} stats={{ success: 7, failed: 0 }} />)
    expect(screen.getByRole("progressbar", { name: "Sort progress" })).toHaveAttribute("aria-valuenow", "25")
    expect(screen.getByText("Total").nextElementSibling?.textContent).toBe((1200).toLocaleString())
    expect(screen.getByText("Sorted").nextElementSibling?.textContent).toBe("300")
    expect(screen.getByText("Left").nextElementSibling?.textContent).toBe("900")
    expect(screen.getByText("ok").nextElementSibling?.textContent).toBe("7")
    expect(screen.queryByText("failed")).toBeNull()
  })

  it("shows the failed row only when something failed, and 0% for an empty folder", () => {
    render(<Stats totalPhotos={0} sortedCount={0} stats={{ success: 0, failed: 2 }} />)
    expect(screen.getByRole("progressbar", { name: "Sort progress" })).toHaveAttribute("aria-valuenow", "0")
    expect(screen.getByText("failed").nextElementSibling?.textContent).toBe("2")
  })
})
