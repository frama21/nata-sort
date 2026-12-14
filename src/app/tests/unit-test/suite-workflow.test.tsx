import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it } from "vitest"

import { AboutTab } from "../../layouts/settings/AboutTab"
import { SettingsDialog } from "../../layouts/settings/SettingsDialog"
import { useSettingsDialog } from "@/shared/stores/settings-dialog.store"
import { usePwaStore } from "@/shared/stores/pwa.store"
import { useStatusStore } from "@/shared/stores/status.store"

afterEach(() => useSettingsDialog.setState({ suiteOpen: false }))

describe("Help menu > Suite workflow", () => {
  it("lists Keyboard shortcuts, Suite workflow, About in that order", async () => {
    const user = userEvent.setup()
    render(<SettingsDialog />)
    await user.click(screen.getByRole("button", { name: "Shortcuts and help" }))
    const items = (await screen.findAllByRole("menuitem")).map(i => i.textContent)
    expect(items.map(t => t?.replace(/\?$/, ""))).toEqual(["Keyboard shortcuts", "Suite workflow", "About NATA"])
  })

  it("opens the dialog: intro, four numbered steps, 'You are here' on NATA, a Close button", async () => {
    const user = userEvent.setup()
    render(<SettingsDialog />)
    await user.click(screen.getByRole("button", { name: "Shortcuts and help" }))
    await user.click(await screen.findByRole("menuitem", { name: /Suite workflow/ }))
    const dialog = await screen.findByRole("dialog", { name: "Suite workflow" })
    expect(dialog).toHaveAccessibleDescription(/^Three apps, one project folder\./)
    const steps = within(dialog).getAllByRole("listitem")
    expect(steps).toHaveLength(4)
    expect(steps.map(s => s.textContent)).toEqual([
      expect.stringMatching(/^1NATA — SortOpen the shoot folder.*You are here$/),
      expect.stringMatching(/^2RONA — Edit/),
      expect.stringMatching(/^3KALA — Video/),
      expect.stringMatching(/^4AI agent \(optional\)Let an AI agent sort.*Settings > MCP/)
    ])
    expect(within(dialog).getAllByText("You are here")).toHaveLength(1)
    // NATA and RONA link to their web apps; KALA is not out yet.
    expect(within(dialog).getByRole("link", { name: /^NATA/ })).toHaveAttribute("href", "https://nata.frama.my.id")
    expect(within(dialog).getByRole("link", { name: /^RONA/ })).toHaveAttribute("href", "https://rona.frama.my.id")
    expect(within(dialog).queryByRole("link", { name: /^KALA/ })).not.toBeInTheDocument()
    expect(steps[2]).toHaveTextContent(/Coming soon$/)
    await user.click(within(dialog).getAllByRole("button", { name: "Close" })[0])
    expect(screen.queryByRole("dialog", { name: "Suite workflow" })).not.toBeInTheDocument()
  })
})

describe("Settings > About > Suite workflow (design-system SettingsDialog, as RONA)", () => {
  it("opens the same Suite workflow dialog", async () => {
    const user = userEvent.setup()
    render(
      <>
        <SettingsDialog />
        <AboutTab />
      </>
    )
    await user.click(screen.getByRole("button", { name: "Suite workflow" }))
    expect(await screen.findByRole("dialog", { name: "Suite workflow" })).toBeInTheDocument()
  })
})

describe("Settings > About > Install NATA", () => {
  it("is a button beside Suite workflow until NATA is installed; without the browser's offer it says how", async () => {
    const user = userEvent.setup()
    const { unmount } = render(<AboutTab />)
    const install = screen.getByRole("button", { name: "Install NATA" })
    expect(install.parentElement).toBe(screen.getByRole("button", { name: "Suite workflow" }).parentElement)
    await user.click(install)
    expect(useStatusStore.getState().statuses.at(-1)?.message).toMatch(/browser's install option/)
    unmount()
    usePwaStore.setState({ installed: true })
    render(<AboutTab />)
    expect(screen.queryByRole("button", { name: "Install NATA" })).not.toBeInTheDocument()
    usePwaStore.setState({ installed: false })
  })
})
