import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi, afterEach } from "bun:test"
import { stubGlobal, unstubAllGlobals } from "@/test/globals"

import { GlobalErrorBoundary } from "../../errors"

// `resetModules()` in another file gives later files their own copy of the globals helper, so undo the stubs here.
afterEach(unstubAllGlobals)

let failing = true
const Bomb = ({ message }: { message: string }) => {
  if (failing) throw new Error(message)
  return <p>All good</p>
}

describe("GlobalErrorBoundary", () => {
  it("renders its children when nothing fails", () => {
    render(
      <GlobalErrorBoundary>
        <p>Fine</p>
      </GlobalErrorBoundary>
    )
    expect(screen.getByText("Fine")).toBeInTheDocument()
  })

  it("shows the error, logs it, and Try again renders the children once they work", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    failing = true
    render(
      <GlobalErrorBoundary>
        <Bomb message="kaboom" />
      </GlobalErrorBoundary>
    )
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong")
    expect(screen.getByRole("alert")).toHaveTextContent("kaboom")
    expect(log.mock.calls.some(c => c[0] === "[GlobalErrorBoundary]")).toBe(true)
    failing = false
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(screen.getByText("All good")).toBeInTheDocument()
  })

  it("falls back to the generic text for an error with no message, and Reload reloads the page", () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const reload = vi.fn()
    stubGlobal("location", { reload })
    failing = true
    render(
      <GlobalErrorBoundary>
        <Bomb message="" />
      </GlobalErrorBoundary>
    )
    expect(screen.getByRole("alert")).toHaveTextContent("The app hit an unexpected error.")
    fireEvent.click(screen.getByRole("button", { name: "Reload" }))
    expect(reload).toHaveBeenCalledTimes(1)
  })
})
