import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it } from "bun:test"
import { stubGlobal, unstubAllGlobals } from "@/test/globals"

import { AboutTab } from "../../layouts/settings/AboutTab"
import { SettingsDialog } from "../../layouts/settings/SettingsDialog"
import { useSettingsDialog } from "@/shared/stores/settings-dialog.store"
import { usePwaStore } from "@/shared/stores/pwa.store"
import { useProjectStore } from "@/shared/stores/project.store"
import { useStatusStore } from "@/shared/stores/status.store"
import { useViewMode } from "@/shared/stores/view-mode.store"

afterEach(() => {
  useSettingsDialog.setState({ suiteOpen: false, open: false, tab: "about" })
  unstubAllGlobals()
})

/** The desktop layout: wide enough, with a mouse (jsdom has no `matchMedia`, which reads as the phone layout). */
const desktop = () =>
  stubGlobal("matchMedia", (q: string) => ({
    matches: !q.includes("max-width"),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {}
  }))

describe("Help menu and the Suite workflow dialog", () => {
  it("with nothing but Keyboard shortcuts to offer, Help opens Settings on Shortcuts directly (no menu)", async () => {
    desktop()
    const user = userEvent.setup()
    render(<SettingsDialog />)
    await user.click(screen.getByRole("button", { name: "Keyboard shortcuts" }))
    expect(screen.queryByRole("menu")).not.toBeInTheDocument()
    expect(useSettingsDialog.getState()).toMatchObject({ open: true, tab: "shortcuts" })
  })

  it("after Help, the Settings button opens on About, not on Shortcuts", async () => {
    desktop()
    const user = userEvent.setup()
    render(<SettingsDialog />)
    await user.click(screen.getByRole("button", { name: "Keyboard shortcuts" }))
    act(() => useSettingsDialog.getState().setOpen(false))
    await user.click(screen.getByRole("button", { name: "Settings" }))
    expect(useSettingsDialog.getState()).toMatchObject({ open: true, tab: "about" })
  })

  it("in the phone layout with a project, Help is the Show/Hide details button itself (no menu)", async () => {
    // A phone: narrow (max-width queries match), no mouse (min-width and pointer queries do not).
    stubGlobal("matchMedia", (q: string) => ({
      matches: q.includes("max-width"),
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {}
    }))
    useProjectStore.setState({ name: "Bookparty", close: () => {} })
    useViewMode.setState({ detailsOpen: false })
    const user = userEvent.setup()
    render(<SettingsDialog />)
    expect(screen.queryByRole("button", { name: "Keyboard shortcuts" })).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Show details" }))
    expect(screen.queryByRole("menu")).not.toBeInTheDocument()
    expect(useViewMode.getState().detailsOpen).toBe(true)
    expect(screen.getByRole("button", { name: "Hide details" })).toHaveAttribute("aria-pressed", "true")
    useProjectStore.setState({ name: null, close: null })
    useViewMode.setState({ detailsOpen: false })
  })

  it("has no Help button in the phone layout without a project (Settings there has no Shortcuts)", () => {
    render(<SettingsDialog />)
    expect(screen.queryByRole("button", { name: "Keyboard shortcuts" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Settings" })).toBeInTheDocument()
  })
  it("opens the dialog: intro, four numbered steps, 'You are here' on NATA, a Close button", async () => {
    const user = userEvent.setup()
    render(
      <>
        <SettingsDialog />
        <AboutTab />
      </>
    )
    await user.click(screen.getByRole("button", { name: "Suite workflow" }))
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

describe("Settings > About > GitHub", () => {
  it("links to NATA's repository in a new tab, after Install NATA", () => {
    render(<AboutTab />)
    const github = screen.getByRole("link", { name: "GitHub" })
    expect(github).toHaveAttribute("href", "https://github.com/frama21/nata-sort")
    expect(github).toHaveAttribute("target", "_blank")
    expect(github).toHaveAttribute("rel", "noopener noreferrer")
    expect(github.previousElementSibling).toBe(screen.getByRole("button", { name: "Install NATA" }))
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
