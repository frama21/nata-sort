import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "bun:test"

import { App } from "../../App"

describe("App", () => {
  it("mounts the providers and the router, with the app shell around the page", async () => {
    render(<App />)
    expect(await screen.findByRole("heading", { name: "NATA" }, { timeout: 8000 })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Skip to content" })).toBeInTheDocument()
  })
})
