import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "bun:test"
import { createMemoryRouter, RouterProvider } from "react-router"

import { RouteErrorBoundary } from "../../routes/route-fallbacks"

const renderFailing = (fail: () => never) => {
  const router = createMemoryRouter(
    [{ path: "/", loader: fail, element: <p>Never</p>, errorElement: <RouteErrorBoundary /> }],
    { initialEntries: ["/"] }
  )
  render(<RouterProvider router={router} />)
}

describe("RouteErrorBoundary", () => {
  it("shows an HTTP error as its status and text", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    renderFailing(() => {
      throw new Response(null, { status: 503, statusText: "Unavailable" })
    })
    expect(await screen.findByRole("alert")).toHaveTextContent("503 Unavailable")
  })

  it("shows an Error's message", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    renderFailing(() => {
      throw new Error("chunk failed")
    })
    expect(await screen.findByRole("alert")).toHaveTextContent("chunk failed")
  })

  it("falls back to a generic message for anything else", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    renderFailing(() => {
      throw "boom"
    })
    expect(await screen.findByRole("alert")).toHaveTextContent("The page failed to load.")
  })
})
