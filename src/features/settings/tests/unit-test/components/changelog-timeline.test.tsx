import { render, screen, within } from "@testing-library/react"
import { describe, expect, it, afterEach } from "bun:test"
import { stubGetter, unstubAllGlobals } from "@/test/globals"

import { ChangelogTimeline } from "../../../components/ChangelogTimeline"

// `resetModules()` in another file gives later files their own copy of the globals helper, so undo the stubs here.
afterEach(unstubAllGlobals)

describe("ChangelogTimeline", () => {
  it("renders every kind of row from CHANGELOG.md when the viewport is tall enough", async () => {
    // happy-dom does no layout: give the scroll area a huge size so the virtual list mounts every row.
    stubGetter(HTMLElement.prototype, "clientHeight", () => 1_000_000)
    stubGetter(HTMLElement.prototype, "clientWidth", () => 800)
    stubGetter(HTMLElement.prototype, "offsetHeight", () => 20) // every row measures 20 px
    render(<ChangelogTimeline />)
    const region = screen.getByRole("region", { name: "Changelog" })
    await screen.findByRole("heading", { level: 3, name: "v2.12.0" })

    // Release headings: versions get a "v", dates are localised, odd dates stay as written.
    expect(
      within(region).getByRole("heading", { level: 3, name: "v2.12.0" }).nextElementSibling
    ).toHaveTextContent("Dec 24, 2026")
    expect(
      within(region).getByRole("heading", { level: 3, name: "v2.10.0" }).nextElementSibling
    ).toHaveTextContent("Dec 14, 2026")
    expect(within(region).getByRole("heading", { level: 3, name: "v1.1.0" }).nextElementSibling).toHaveTextContent(
      "2025-05"
    )

    // Section titles, with their tone.
    const added = within(region).getAllByRole("heading", { level: 4, name: "Added" })[0]
    expect(added.className).toContain("text-success")
    expect(within(region).getAllByRole("heading", { level: 4, name: "Changed" })[0].className).toContain(
      "text-accent-strong"
    )
    expect(within(region).getAllByRole("heading", { level: 4, name: "Fixed" })[0].className).toContain(
      "text-warning"
    )

    // Inline markup: `code` and **bold** become elements, links keep only their label.
    expect(region.querySelector("code")).not.toBeNull()
    expect(region.querySelector("strong")).not.toBeNull()
    expect(region.textContent).not.toContain("](")
    expect(region.textContent).not.toContain("**")

    // Block-quote notices render as their own paragraph.
    expect(region.querySelector("p.rounded-md")).not.toBeNull()
  })
})
