import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { useMcpStore, DEFAULT_MCP_PORT } from "@/shared/stores/mcp.store"
import { useSettingsDialog } from "@/shared/stores/settings-dialog.store"
import { useStatusStore } from "@/shared/stores/status.store"

import { ClaudeCodeTab } from "../../layouts/settings/ClaudeCodeTab"
import {
  currentMcpContext,
  MCP_CONFIG_FORMATS,
  mcpConfigSnippet,
  type McpConfigContext
} from "../../layouts/settings/mcp-config"
import { SettingsPanel } from "../../layouts/settings/SettingsPanel"

const PROD: McpConfigContext = { origin: "https://nata.example" }
const DEV: McpConfigContext = { origin: "http://localhost:5174" }

describe("Settings > MCP", () => {
  beforeEach(() => {
    useMcpStore.setState({ port: DEFAULT_MCP_PORT })
    useStatusStore.setState({ statuses: [] })
  })

  it("names the tab MCP", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({
      matches: q.includes("pointer: fine") || q.includes("min-width"),
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {}
    }))
    useSettingsDialog.setState({ tab: "about" })
    render(<SettingsPanel open onOpenChange={() => {}} />)
    expect(await screen.findByRole("tab", { name: "MCP" })).toBeInTheDocument()
    expect(screen.queryByRole("tab", { name: "Claude Code" })).not.toBeInTheDocument()
    vi.unstubAllGlobals()
  })

  it("omits env at the default port and adds NATA_MCP_PORT at another", () => {
    expect(mcpConfigSnippet(DEFAULT_MCP_PORT, PROD)).not.toContain("env")
    expect(JSON.parse(mcpConfigSnippet(45000, PROD)).mcpServers.nata.env).toEqual({ NATA_MCP_PORT: "45000" })
  })

  it("always fetches the package from the app's own /mcp with npx, in dev too (no repo path)", () => {
    expect(JSON.parse(mcpConfigSnippet(DEFAULT_MCP_PORT, PROD)).mcpServers.nata).toEqual({
      command: "npx",
      args: ["-y", "https://nata.example/mcp"]
    })
    expect(JSON.parse(mcpConfigSnippet(DEFAULT_MCP_PORT, DEV)).mcpServers.nata).toEqual({
      command: "npx",
      args: ["-y", "http://localhost:5174/mcp"]
    })
  })

  it("shows the snippet for the current port", () => {
    useMcpStore.setState({ port: 45000 })
    render(<ClaudeCodeTab />)
    // The main config and the two folded formats all carry the port.
    expect(screen.getAllByText(/NATA_MCP_PORT/)).toHaveLength(1 + MCP_CONFIG_FORMATS.length)
  })

  it("copy writes the snippet and shows the toast", async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue()
    render(<ClaudeCodeTab />)
    await user.click(screen.getByRole("button", { name: "Copy config" }))
    expect(writeText).toHaveBeenCalledWith(mcpConfigSnippet(DEFAULT_MCP_PORT, currentMcpContext()))
    await vi.waitFor(() =>
      expect(useStatusStore.getState().statuses.map(s => s.message)).toContain("Config copied")
    )
  })

  it("gives VS Code its servers format and Codex CLI its TOML, with the same server and port rule", () => {
    const [vscode, codex] = MCP_CONFIG_FORMATS
    expect(JSON.parse(vscode.snippet(DEFAULT_MCP_PORT, PROD))).toEqual({
      servers: { nata: { type: "stdio", command: "npx", args: ["-y", "https://nata.example/mcp"] } }
    })
    expect(JSON.parse(vscode.snippet(45000, PROD)).servers.nata.env).toEqual({ NATA_MCP_PORT: "45000" })
    expect(codex.snippet(DEFAULT_MCP_PORT, PROD)).toBe(
      '[mcp_servers.nata]\ncommand = "npx"\nargs = ["-y", "https://nata.example/mcp"]'
    )
    expect(codex.snippet(45000, PROD)).toContain('env = { NATA_MCP_PORT = "45000" }')
  })

  it("folds the other formats and copies the one opened", async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue()
    render(<ClaudeCodeTab />)
    const codex = screen.getByRole("button", { name: /Codex CLI/ })
    expect(codex).toHaveAttribute("aria-expanded", "false")
    expect(screen.getAllByRole("button", { name: "Copy config" })).toHaveLength(1)
    await user.click(codex)
    expect(codex).toHaveAttribute("aria-expanded", "true")
    const buttons = screen.getAllByRole("button", { name: "Copy config" })
    await user.click(buttons[buttons.length - 1])
    expect(writeText).toHaveBeenCalledWith(MCP_CONFIG_FORMATS[1].snippet(DEFAULT_MCP_PORT, currentMcpContext()))
  })

  it("names no single agent outside the format list", () => {
    render(<ClaudeCodeTab />)
    expect(screen.getByText(/Works with any AI agent that supports MCP/)).toBeInTheDocument()
    expect(screen.queryByText(/Allow Claude Code/)).not.toBeInTheDocument()
  })
})
