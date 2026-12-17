import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "bun:test"

import { BootSplash } from "@/shared/components/brand/BootSplash"

describe("BootSplash", () => {
  it("announces loading as a status and draws only the mark: no bar, no spinner, no visible text", () => {
    const { container } = render(<BootSplash />)

    expect(screen.getByRole("status")).toHaveTextContent("Loading page…")
    expect(container.querySelector("svg.boot-mark")).toBeInTheDocument()
    expect(container.querySelector(".boot-track, .boot-bar")).toBeNull()
  })

  it("does not repeat the static copy's delayed fade-in, so the handoff does not blink", () => {
    const { container } = render(<BootSplash />)

    expect(container.querySelector(".boot-html")).toBeNull()
  })

  it("leaves a fading ghost when it unmounts, and none with Reduce motion", () => {
    document.querySelectorAll(".boot-ghost").forEach(g => g.remove()) // left by the other tests
    const first = render(<BootSplash />)
    first.unmount()
    expect(document.querySelector(".boot-ghost")).not.toBeNull()
    document.querySelectorAll(".boot-ghost").forEach(g => g.remove())

    document.documentElement.dataset.reduceMotion = "true"
    const second = render(<BootSplash />)
    second.unmount()
    expect(document.querySelector(".boot-ghost")).toBeNull()
    delete document.documentElement.dataset.reduceMotion
  })
})
