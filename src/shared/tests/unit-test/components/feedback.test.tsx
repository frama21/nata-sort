import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test"

import { ActivityIndicator } from "@/shared/components/feedback/ActivityIndicator"
import { StatusIndicator } from "@/shared/components/feedback/StatusIndicator"
import { stubGlobal } from "@/test/globals"
import { useStatusStore } from "@/shared/stores/status.store"

describe("ActivityIndicator", () => {
  it("shows a spinner and the message while busy", () => {
    render(<ActivityIndicator activity={{ phase: "loading", message: "Reading photos…" }} />)
    expect(screen.getByRole("group", { name: "Reading photos…" })).toHaveAttribute("title", "Reading photos…")
    expect(screen.getAllByText("Reading photos…")).toHaveLength(2) // the visible text and the live region
    expect(document.querySelector("svg.animate-spin")).not.toBeNull()
  })

  it("is a check and 'Saved' when idle, with the text hidden on a phone", () => {
    render(<ActivityIndicator activity={{ phase: "saved", message: null }} />)
    expect(screen.getByRole("group", { name: "Saved" })).toBeInTheDocument()
    expect(document.querySelector("svg.animate-spin")).toBeNull()
    expect(screen.getAllByText("Saved")[0]!.className).toContain("max-md:hidden")
  })

  it("keeps a message on a phone, treats saving as busy, and drops the padding when flush", () => {
    const { rerender } = render(<ActivityIndicator activity={{ phase: "saving", message: "Saving…" }} flush />)
    const group = screen.getByRole("group", { name: "Saving…" })
    expect(group.className).not.toContain("px-2")
    expect(screen.getAllByText("Saving…")[0]!.className).not.toContain("max-md:hidden")
    expect(document.querySelector("svg.animate-spin")).not.toBeNull()

    rerender(<ActivityIndicator activity={{ phase: "saved", message: "Moved" }} />)
    expect(screen.getByRole("group", { name: "Moved" }).className).toContain("px-2")
  })
})

describe("StatusIndicator", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useStatusStore.setState({ statuses: [] })
  })
  afterEach(() => {
    vi.useRealTimers()
    useStatusStore.setState({ statuses: [] })
  })

  const add = (
    type: "loading" | "success" | "info" | "error",
    message: string,
    icon: "folder" | "file" = "folder"
  ) => act(() => useStatusStore.getState().addStatus({ type, message, icon }))

  it("has an assertive region for errors and a polite one for the rest, always mounted", () => {
    render(<StatusIndicator />)
    const regions = screen.getAllByRole("status", { hidden: true })
    expect(regions.map(r => r.getAttribute("aria-live"))).toEqual(["assertive", "polite"])

    add("error", "Save failed")
    add("info", "Moved 2 photos")
    expect(regions[0]).toHaveTextContent("Save failed")
    expect(regions[1]).toHaveTextContent("Moved 2 photos")
  })

  it("leaves file activity to the activity indicator", () => {
    render(<StatusIndicator />)
    add("loading", "Reading…", "file")
    add("success", "Sorted", "file")
    expect(screen.queryByText("Reading…")).toBeNull()
    expect(screen.queryByText("Sorted")).toBeNull()
  })

  it("sits bottom right, and bottom centre on a phone", () => {
    const { unmount } = render(<StatusIndicator />)
    expect(document.querySelector('[data-slot="toast-region"]')).toHaveAttribute("data-position", "bottom-right")
    unmount()

    stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
    render(<StatusIndicator />)
    expect(document.querySelector('[data-slot="toast-region"]')).toHaveAttribute("data-position", "bottom-center")
  })

  it("a loading toast has a spinner and no close button, and stays", () => {
    render(<StatusIndicator />)
    add("loading", "Opening folder…")
    expect(document.querySelector("svg.animate-spin")).not.toBeNull()
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull()
    act(() => void vi.advanceTimersByTime(60_000))
    expect(screen.getByText("Opening folder…")).toBeInTheDocument()
  })

  it("a success toast leaves after 3 s and its exit animation, an info toast too", () => {
    render(<StatusIndicator />)
    add("success", "Moved")
    add("info", "Heads up")
    act(() => void vi.advanceTimersByTime(2999))
    expect(screen.getByText("Moved")).toBeInTheDocument()
    act(() => void vi.advanceTimersByTime(1))
    expect(screen.getByText("Moved").parentElement!.className).toContain("animate-toast-out")
    expect(useStatusStore.getState().statuses).toHaveLength(2)
    act(() => void vi.advanceTimersByTime(200))
    expect(screen.queryByText("Moved")).toBeNull()
    expect(screen.queryByText("Heads up")).toBeNull()
  })

  it("hover and focus pause the expiry", () => {
    render(<StatusIndicator />)
    add("success", "Moved")
    const toast = screen.getByText("Moved").parentElement!
    fireEvent.mouseEnter(toast)
    act(() => void vi.advanceTimersByTime(10_000))
    expect(screen.getByText("Moved")).toBeInTheDocument()

    fireEvent.mouseLeave(toast)
    fireEvent.focus(toast)
    act(() => void vi.advanceTimersByTime(10_000))
    expect(screen.getByText("Moved")).toBeInTheDocument()

    fireEvent.blur(toast)
    act(() => void vi.advanceTimersByTime(3000))
    act(() => void vi.advanceTimersByTime(200))
    expect(screen.queryByText("Moved") === null).toBe(true)
  })

  it("an error stays until its close button is pressed", () => {
    render(<StatusIndicator />)
    add("error", "Save failed")
    act(() => void vi.advanceTimersByTime(60_000))
    expect(screen.getByText("Save failed")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Close" }))
    act(() => void vi.advanceTimersByTime(200))
    expect(screen.queryByText("Save failed")).toBeNull()
  })
})
