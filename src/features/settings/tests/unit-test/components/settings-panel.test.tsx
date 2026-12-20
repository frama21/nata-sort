import { act, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterAll, afterEach, describe, expect, it, mock, vi } from "bun:test"
import { stubGlobal, unstubAllGlobals } from "@/test/globals"
import { waitUntil } from "@/test/wait"
import { resetModules } from "@/test/modules"

import { DEFAULT_MCP_PORT, useMcpStore } from "@/shared/stores/mcp.store"
import { usePwaStore } from "@/shared/stores/pwa.store"
import { useProjectStore } from "@/shared/stores/project.store"
import { useSettingsDialog } from "@/shared/stores/settings-dialog.store"
import { useStatusStore } from "@/shared/stores/status.store"
import { useViewMode } from "@/shared/stores/view-mode.store"
import { AboutTab } from "../../../components/AboutTab"
import { ClaudeCodeTab } from "../../../components/ClaudeCodeTab"
import { SettingsDialog } from "../../../components/SettingsDialog"
import { SettingsPanel } from "../../../components/SettingsPanel"
import { ThemeProvider } from "@/shared/components/theme-provider"

// `resetModules()` in another file gives later files their own copy of the globals helper, so undo the stubs here.
afterEach(unstubAllGlobals)

const media = (matches: (q: string) => boolean) =>
  stubGlobal("matchMedia", (q: string) => ({
    matches: matches(q),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {}
  }))
const desktop = () => media(q => !q.includes("max-width"))

afterEach(() => {
  useSettingsDialog.setState({ open: false, tab: "about", suiteOpen: false })
  useProjectStore.setState({ name: null, close: null })
  useViewMode.setState({ detailsOpen: false })
  useMcpStore.setState({ port: DEFAULT_MCP_PORT })
  useStatusStore.setState({ statuses: [] })
  usePwaStore.setState({ installEvent: null, installed: false })
})

describe("SettingsPanel", () => {
  it("switches tabs, and remembers the one chosen", async () => {
    desktop()
    const user = userEvent.setup()
    render(
      <ThemeProvider>
        <SettingsPanel open onOpenChange={() => {}} />
      </ThemeProvider>
    )
    await user.click(await screen.findByRole("tab", { name: "Appearance" }))
    expect(useSettingsDialog.getState().tab).toBe("appearance")
    expect(screen.getByRole("switch", { name: "Reduce animations" })).toBeInTheDocument()
    await user.click(screen.getByRole("tab", { name: "Shortcuts" }))
    expect(useSettingsDialog.getState().tab).toBe("shortcuts")
  })

  it("lands on the requested tab each time it opens, and shows About for a tab the phone layout lacks", () => {
    media(() => false)
    useSettingsDialog.setState({ tab: "shortcuts" })
    const { rerender } = render(
      <ThemeProvider>
        <SettingsPanel open={false} onOpenChange={() => {}} />
      </ThemeProvider>
    )
    expect(screen.queryByRole("tab", { name: "Shortcuts" })).toBeNull()
    useSettingsDialog.setState({ tab: "appearance" })
    rerender(
      <ThemeProvider>
        <SettingsPanel open onOpenChange={() => {}} />
      </ThemeProvider>
    )
    expect(screen.getByRole("tab", { name: "Appearance", selected: true })).toBeInTheDocument()
    rerender(
      <ThemeProvider>
        <SettingsPanel open={false} onOpenChange={() => {}} />
      </ThemeProvider>
    )
    useSettingsDialog.setState({ tab: "claude" })
    rerender(
      <ThemeProvider>
        <SettingsPanel open onOpenChange={() => {}} />
      </ThemeProvider>
    )
    expect(screen.getByRole("tab", { name: "About", selected: true })).toBeInTheDocument()
  })

  it("loads the changelog when its tab opens", async () => {
    desktop()
    const user = userEvent.setup()
    render(
      <ThemeProvider>
        <SettingsPanel open onOpenChange={() => {}} />
      </ThemeProvider>
    )
    await user.click(await screen.findByRole("tab", { name: "Changelog" }))
    expect(await screen.findByRole("region", { name: "Changelog" })).toBeInTheDocument()
  })
})

describe("SettingsPanel when the changelog chunk fails to load", () => {
  const chunk = new URL("../../../components/ChangelogTimeline.tsx", import.meta.url).pathname
  let real: object = {}
  // Bun keeps a replaced module for the rest of the run: put the real chunk back for the files after this one.
  afterAll(() => {
    mock.module(chunk, () => real)
  })

  it("degrades to a message in the tab instead of throwing", async () => {
    desktop()
    real = { ...(await import(chunk)) }
    resetModules() // the chunk must not be loaded when it is replaced, or Bun runs the replacement at once
    mock.module(chunk, () => {
      throw new Error("chunk failed")
    })
    const { SettingsPanel: Fresh } = await import("../../../components/SettingsPanel")
    const user = userEvent.setup()
    render(<Fresh open onOpenChange={() => {}} />)
    await user.click(await screen.findByRole("tab", { name: "Changelog" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("The changelog could not be loaded")
  })
})

describe("SettingsDialog keyboard", () => {
  it("opens Shortcuts on ?, Settings on Ctrl+, and ⌘+,, and ignores other keys", () => {
    desktop()
    render(<SettingsDialog />)
    fireEvent.keyDown(window, { key: "x" })
    expect(useSettingsDialog.getState().open).toBe(false)
    fireEvent.keyDown(window, { key: "?" })
    expect(useSettingsDialog.getState()).toMatchObject({ open: true, tab: "shortcuts" })
    act(() => useSettingsDialog.setState({ open: false }))
    fireEvent.keyDown(window, { key: ",", ctrlKey: true })
    expect(useSettingsDialog.getState()).toMatchObject({ open: true, tab: "about" })
    act(() => useSettingsDialog.setState({ open: false }))
    fireEvent.keyDown(window, { key: ",", metaKey: true })
    expect(useSettingsDialog.getState().open).toBe(true)
    act(() => useSettingsDialog.setState({ open: false }))
    fireEvent.keyDown(window, { key: "?", ctrlKey: true })
    fireEvent.keyDown(window, { key: ",", ctrlKey: true, altKey: true })
    expect(useSettingsDialog.getState().open).toBe(false)
  })

  it("stays quiet while typing in a field or inside a modal", () => {
    desktop()
    render(
      <>
        <SettingsDialog />
        <input aria-label="name" />
        <textarea aria-label="notes" />
        <div data-modal="true">
          <button>inside</button>
        </div>
      </>
    )
    fireEvent.keyDown(screen.getByLabelText("name"), { key: "?" })
    fireEvent.keyDown(screen.getByLabelText("notes"), { key: "?" })
    fireEvent.keyDown(screen.getByRole("button", { name: "inside" }), { key: "?" })
    expect(useSettingsDialog.getState().open).toBe(false)
    const event = new KeyboardEvent("keydown", { key: "?", bubbles: true, cancelable: true })
    event.preventDefault()
    window.dispatchEvent(event)
    expect(useSettingsDialog.getState().open).toBe(false)
  })
})

describe("SettingsDialog help menu", () => {
  it("below 1080 px with a project and a mouse, Help is a menu: details first, then Keyboard shortcuts", async () => {
    media(q => q.includes("max-width") || q.includes("pointer: fine") || q.includes("min-width"))
    useProjectStore.setState({ name: "Bookparty", close: () => {} })
    render(<SettingsDialog />)
    const trigger = screen.getByRole("button", { name: "Shortcuts and help" })
    fireEvent.pointerDown(trigger)
    fireEvent.click(trigger)
    fireEvent.click(await screen.findByRole("menuitem", { name: /Show details/ }))
    expect(useViewMode.getState().detailsOpen).toBe(true)

    await waitUntil(() => expect(screen.queryByRole("menu")).toBeNull())
    fireEvent.pointerDown(trigger)
    fireEvent.click(trigger)
    fireEvent.click(await screen.findByRole("menuitem", { name: /Hide details/ }))
    expect(useViewMode.getState().detailsOpen).toBe(false)
    await waitUntil(() => expect(screen.queryByRole("menu")).toBeNull())

    fireEvent.pointerDown(trigger)
    fireEvent.click(trigger)
    fireEvent.click(await screen.findByRole("menuitem", { name: /Keyboard shortcuts/ }))
    expect(useSettingsDialog.getState()).toMatchObject({ open: true, tab: "shortcuts" })
  })
})

describe("Settings > About > Install NATA", () => {
  it("shows the browser's install prompt when it offered one", async () => {
    const prompt = vi.fn(() => Promise.resolve())
    usePwaStore.setState({
      installEvent: { prompt, userChoice: Promise.resolve({ outcome: "accepted" }) } as never
    })
    render(<AboutTab />)
    await userEvent.setup().click(screen.getByRole("button", { name: "Install NATA" }))
    expect(prompt).toHaveBeenCalledTimes(1)
    expect(usePwaStore.getState().installEvent).toBeNull()
  })
})

describe("Settings > MCP > port", () => {
  const port = () => screen.getByRole("spinbutton", { name: "Port" })

  it("applies a valid port on Enter and on blur", async () => {
    const user = userEvent.setup()
    render(<ClaudeCodeTab />)
    await user.clear(port())
    await user.type(port(), "45000{Enter}")
    expect(useMcpStore.getState().port).toBe(45000)
    await user.clear(port())
    await user.type(port(), "46000")
    await user.tab()
    expect(useMcpStore.getState().port).toBe(46000)
  })

  it("refuses an out-of-range port on Enter with a message, and drops it on blur", async () => {
    const user = userEvent.setup()
    render(<ClaudeCodeTab />)
    await user.clear(port())
    await user.type(port(), "80{Enter}")
    expect(useMcpStore.getState().port).toBe(DEFAULT_MCP_PORT)
    expect(screen.getByText("Use a port from 1024 to 65535.")).toBeInTheDocument()
    await user.tab()
    expect(screen.queryByText("Use a port from 1024 to 65535.")).toBeNull()
    expect(port()).toHaveValue(DEFAULT_MCP_PORT)
  })

  it("ignores Enter and blur when nothing was typed", async () => {
    const user = userEvent.setup()
    render(<ClaudeCodeTab />)
    await user.click(port())
    await user.keyboard("{Enter}")
    await user.tab()
    expect(useMcpStore.getState().port).toBe(DEFAULT_MCP_PORT)
  })
})
