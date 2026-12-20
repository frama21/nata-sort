import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "bun:test"

import { ErrorBanner } from "@/shared/components/ui/error-banner"

describe("ErrorBanner", () => {
  it("shows the message with a way to dismiss it", () => {
    const onClose = vi.fn()
    render(<ErrorBanner message="Could not read the folder" onClose={onClose} />)
    expect(screen.getByText("Could not read the folder")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Close" }))
    expect(onClose).toHaveBeenCalled()
  })
})
