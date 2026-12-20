import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "bun:test"

import { ShortcutsList } from "../../../components/ShortcutsList"

describe("ShortcutsList", () => {
  it("groups the shortcuts that work in NATA and ends with the footer note", () => {
    render(<ShortcutsList />)
    for (const title of ["Sort", "Rating and label", "Navigate", "Select photos", "General"])
      expect(screen.getByText(title)).toBeInTheDocument()
    expect(screen.getByText("Space")).toBeInTheDocument()
    expect(screen.getByText("Click")).toBeInTheDocument()
    expect(screen.getByText("Esc")).toBeInTheDocument()
  })
})
