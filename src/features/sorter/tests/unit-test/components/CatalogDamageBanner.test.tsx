import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { CatalogDamageBanner } from "../../../components/CatalogDamageBanner"

describe("CatalogDamageBanner", () => {
  it("shows nothing for a healthy or dismissed catalog", () => {
    const props = { onRecover: vi.fn(), onDismiss: vi.fn() }
    const { container, rerender } = render(<CatalogDamageBanner damage={null} {...props} />)
    expect(container).toBeEmptyDOMElement()
    rerender(<CatalogDamageBanner damage={{ backup: true, hidden: true }} {...props} />)
    expect(container).toBeEmptyDOMElement()
  })

  it("offers only 'Restore from backup' when a valid backup exists, and runs it", async () => {
    const onRecover = vi.fn().mockResolvedValue(undefined)
    render(
      <CatalogDamageBanner damage={{ backup: true, hidden: false }} onRecover={onRecover} onDismiss={vi.fn()} />
    )
    expect(screen.getByRole("alert")).toHaveTextContent("Shared catalog is damaged")
    expect(screen.queryByRole("button", { name: "Start a new catalog" })).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: "Restore from backup" }))
    expect(onRecover).toHaveBeenCalledOnce()
  })

  it("offers 'Start a new catalog' without a backup; close hides it", async () => {
    const onDismiss = vi.fn()
    render(
      <CatalogDamageBanner damage={{ backup: false, hidden: false }} onRecover={vi.fn()} onDismiss={onDismiss} />
    )
    expect(screen.queryByRole("button", { name: "Restore from backup" })).toBeNull()
    expect(screen.getByRole("button", { name: "Start a new catalog" })).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Close" }))
    expect(onDismiss).toHaveBeenCalledOnce()
  })
})
