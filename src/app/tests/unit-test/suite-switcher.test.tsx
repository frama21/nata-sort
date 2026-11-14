import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { SuiteSwitcher } from "@/app/layouts/SuiteSwitcher"
import { TooltipProvider } from "@/shared/components/ui/tooltip"

describe("SuiteSwitcher", () => {
  it("lists the suite apps in workflow order and marks the current one", () => {
    render(
      <TooltipProvider>
        <SuiteSwitcher />
      </TooltipProvider>
    )
    const nav = screen.getByRole("navigation", { name: "Suite apps" })
    expect([...nav.querySelectorAll("a")].map(a => a.textContent)).toEqual(["NATA", "RONA", "KALA"])
    expect(screen.getByRole("link", { name: "NATA" })).toHaveAttribute("aria-current", "page")
  })

  it("opens the other apps on their own domain in a new tab, without handing over the opener", () => {
    render(
      <TooltipProvider>
        <SuiteSwitcher />
      </TooltipProvider>
    )
    const rona = screen.getByRole("link", { name: "Open RONA in a new tab" })
    expect(rona).toHaveAttribute("href", "https://rona.frama.my.id")
    expect(rona).toHaveAttribute("target", "_blank")
    expect(rona).toHaveAttribute("rel", "noopener")
    expect(screen.getByRole("link", { name: "Open KALA in a new tab" })).toHaveAttribute(
      "href",
      "https://kala.frama.my.id"
    )
  })
})
