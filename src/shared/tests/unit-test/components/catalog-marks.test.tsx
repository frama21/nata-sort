import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { CatalogMarks, ThumbCatalogChips, ThumbCompactChip } from "@/shared/components/ui/catalog-marks"

describe("CatalogMarks", () => {
  it("reads as a picture of the rating when it cannot be changed", () => {
    render(<CatalogMarks rating={3} />)
    expect(screen.getByRole("img", { name: "Rating 3 of 5" })).toBeInTheDocument()
    expect(screen.queryByRole("radio")).toBeNull()
    expect(screen.queryByRole("img", { name: /^Label/ })).toBeNull()
  })

  it("shows no stars filled for no rating", () => {
    render(<CatalogMarks />)
    const stars = screen.getByRole("img", { name: "Rating 0 of 5" })
    expect(stars.querySelectorAll("svg.fill-current")).toHaveLength(0)
    expect(stars.querySelectorAll("svg")).toHaveLength(5)
  })

  it("names the colour label, and picked and rejected flags with a word", () => {
    const { rerender } = render(<CatalogMarks label="green" flag="pick" />)
    expect(screen.getByRole("img", { name: "Label Green" })).toBeInTheDocument()
    expect(screen.getByText("Picked")).toBeInTheDocument()
    expect(screen.queryByText("Rejected")).toBeNull()

    rerender(<CatalogMarks flag="reject" />)
    expect(screen.getByText("Rejected")).toBeInTheDocument()
    expect(screen.queryByText("Picked")).toBeNull()
    expect(screen.queryByRole("img", { name: /^Label/ })).toBeNull()
  })

  it("with a handler the stars are a radio group that sets, and the current star clears", async () => {
    const user = userEvent.setup()
    const onRating = vi.fn()
    render(<CatalogMarks rating={2} onRating={onRating} />)
    expect(screen.getByRole("radiogroup", { name: "Rating 2 of 5" })).toBeInTheDocument()
    expect(screen.getByRole("radio", { name: "2 stars" })).toHaveAttribute("aria-checked", "true")
    expect(screen.getByRole("radio", { name: "1 star" })).toHaveAttribute("aria-checked", "false")

    await user.click(screen.getByRole("radio", { name: "5 stars" }))
    expect(onRating).toHaveBeenLastCalledWith(5)
    await user.click(screen.getByRole("radio", { name: "2 stars" }))
    expect(onRating).toHaveBeenLastCalledWith(0)
  })

  it("disables the stars of a read-only catalog", () => {
    render(<CatalogMarks rating={1} onRating={() => {}} disabled />)
    for (const star of screen.getAllByRole("radio")) expect(star).toBeDisabled()
  })
})

describe("ThumbCatalogChips", () => {
  it("shows nothing without data", () => {
    const { container } = render(<ThumbCatalogChips />)
    expect(container.innerHTML).toBe("")
  })

  it("shows a chip each for the rating, the label and a pick", () => {
    render(<ThumbCatalogChips rating={4} label="red" flag="pick" />)
    expect(within(screen.getByRole("img", { name: "Rating 4 of 5" })).getByText("4")).toBeInTheDocument()
    expect(screen.getByRole("img", { name: "Label Red" })).toBeInTheDocument()
    expect(screen.getByRole("img", { name: "Picked" })).toBeInTheDocument()
  })

  it("marks a reject with its own icon and leaves a zero rating out", () => {
    render(<ThumbCatalogChips rating={0} flag="reject" />)
    expect(screen.getByRole("img", { name: "Rejected" })).toBeInTheDocument()
    expect(screen.queryByRole("img", { name: /^Rating/ })).toBeNull()
  })
})

describe("ThumbCompactChip", () => {
  it("shows nothing without data", () => {
    const { container } = render(<ThumbCompactChip />)
    expect(container.innerHTML).toBe("")
  })

  it("is one chip whose name has the rating, label and flag in words", () => {
    render(<ThumbCompactChip rating={5} label="blue" flag="pick" />)
    const chip = screen.getByRole("img", { name: "Rating 5 of 5, Label Blue, Picked" })
    expect(chip).toHaveTextContent("5")
  })

  it("names only what is set, and a reject reads as Rejected", () => {
    const { rerender } = render(<ThumbCompactChip flag="reject" />)
    expect(screen.getByRole("img", { name: "Rejected" })).toBeInTheDocument()

    rerender(<ThumbCompactChip label="purple" />)
    expect(screen.getByRole("img", { name: "Label Purple" })).toBeInTheDocument()

    rerender(<ThumbCompactChip rating={1} />)
    expect(screen.getByRole("img", { name: "Rating 1 of 5" })).toBeInTheDocument()
  })
})

describe("a custom (hex) label", () => {
  it("is painted from the validated hex and named by it, in the info panel", () => {
    render(<CatalogMarks label="#14b8a6" />)
    const dot = screen.getByRole("img", { name: "Label #14b8a6" })
    expect(dot.firstElementChild).toHaveStyle({ backgroundColor: "#14b8a6" })
    expect(dot.firstElementChild!.className).toContain("shadow-[inset_0_0_0_1px_var(--border-strong)]")
  })

  it("keeps a preset on its token, without the inner line", () => {
    render(<CatalogMarks label="red" />)
    const dot = screen.getByRole("img", { name: "Label Red" }).firstElementChild as HTMLElement
    expect(dot.style.backgroundColor).toBe("var(--label-red)")
    expect(dot.className).not.toContain("border-strong")
  })

  it("shows on the thumbnail chips and the compact chip", () => {
    const { rerender } = render(<ThumbCatalogChips label="#14b8a6" />)
    expect(screen.getByRole("img", { name: "Label #14b8a6" }).firstElementChild).toHaveStyle({
      backgroundColor: "#14b8a6"
    })
    rerender(<ThumbCompactChip rating={2} label="#14b8a6" />)
    const chip = screen.getByRole("img", { name: "Rating 2 of 5, Label #14b8a6" })
    expect(chip.querySelector("[style]")).toHaveStyle({ backgroundColor: "#14b8a6" })
  })
})

describe("thumbnail chip tooltips", () => {
  const tipAfterHover = async (target: HTMLElement) => {
    await userEvent.hover(target)
    return waitFor(() => {
      const el = document.querySelector('[data-slot="tooltip"]')
      expect(el).not.toBeNull()
      return el!
    })
  }

  it("names the rating, label and flag chips on hover, with the same words as the controls", async () => {
    const { unmount } = render(<ThumbCatalogChips rating={4} label="red" flag="pick" />)
    expect(await tipAfterHover(screen.getByRole("img", { name: "Rating 4 of 5" }))).toHaveTextContent(
      "Rating 4 of 5"
    )
    await userEvent.unhover(screen.getByRole("img", { name: "Rating 4 of 5" }))
    expect(await tipAfterHover(screen.getByRole("img", { name: "Label Red" }))).toHaveTextContent("Label Red")
    unmount()
  })

  it("names a rejected flag chip", async () => {
    render(<ThumbCatalogChips flag="reject" />)
    expect(await tipAfterHover(screen.getByRole("img", { name: "Rejected" }))).toHaveTextContent("Rejected")
  })

  it("names the compact chip with all its words", async () => {
    render(<ThumbCompactChip rating={2} flag="pick" />)
    expect(await tipAfterHover(screen.getByRole("img", { name: "Rating 2 of 5, Picked" }))).toHaveTextContent(
      "Rating 2 of 5, Picked"
    )
  })
})
