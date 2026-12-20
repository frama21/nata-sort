import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "bun:test"
import { waitUntil } from "@/test/wait"
import { stubGlobal, unstubAllGlobals } from "@/test/globals"

import { useMcpStore, DEFAULT_MCP_PORT } from "@/shared/stores/mcp.store"
import { useSettingsDialog } from "@/shared/stores/settings-dialog.store"
import { useStatusStore } from "@/shared/stores/status.store"

import { ClaudeCodeTab } from "../../../components/ClaudeCodeTab"
import { MCP_AGENT_GROUPS } from "../../../constants"
import { agentGroupSnippet, agentGroupTitle, currentMcpContext, mcpConfigSnippet } from "../../../helpers"
import type { McpConfigContext } from "../../../types"
import { SettingsPanel } from "../../../components/SettingsPanel"

const PROD: McpConfigContext = { origin: "https://nata.example" }
const DEV: McpConfigContext = { origin: "http://localhost:5174" }

describe("Settings > MCP", () => {
  beforeEach(() => {
    useMcpStore.setState({ port: DEFAULT_MCP_PORT })
    useStatusStore.setState({ statuses: [] })
  })

  it("names the tab MCP", async () => {
    stubGlobal("matchMedia", (q: string) => ({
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
    unstubAllGlobals()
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
    // Every section's config carries the port (closed sections stay in the DOM, hidden).
    expect(screen.getAllByText(/NATA_MCP_PORT/, { ignore: "code" })).toHaveLength(MCP_AGENT_GROUPS.length)
  })

  it("has no standalone config in step 1; the open mcpServers section copies it and shows the toast", async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue()
    render(<ClaudeCodeTab />)
    expect(screen.queryByRole("button", { name: "Copy config" })).not.toBeInTheDocument()
    await user.click(
      screen.getByRole("button", { name: `Copy config for ${agentGroupTitle(MCP_AGENT_GROUPS[0])}` })
    )
    expect(writeText).toHaveBeenCalledWith(mcpConfigSnippet(DEFAULT_MCP_PORT, currentMcpContext()))
    await waitUntil(() =>
      expect(useStatusStore.getState().statuses.map(s => s.message)).toContain("Config copied")
    )
  })

  it("gives VS Code its servers format and Codex CLI its TOML, with the same server and port rule", () => {
    const [, vscode, codex] = MCP_AGENT_GROUPS
    expect(JSON.parse(agentGroupSnippet(vscode, DEFAULT_MCP_PORT, PROD))).toEqual({
      servers: { nata: { type: "stdio", command: "npx", args: ["-y", "https://nata.example/mcp"] } }
    })
    expect(JSON.parse(agentGroupSnippet(vscode, 45000, PROD)).servers.nata.env).toEqual({ NATA_MCP_PORT: "45000" })
    expect(agentGroupSnippet(codex, DEFAULT_MCP_PORT, PROD)).toBe(
      '[mcp_servers.nata]\ncommand = "npx"\nargs = ["-y", "https://nata.example/mcp"]'
    )
    expect(agentGroupSnippet(codex, 45000, PROD)).toContain('env = { NATA_MCP_PORT = "45000" }')
  })

  it("groups agents by config format, the first open, and copies the one opened", async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue()
    render(<ClaudeCodeTab />)
    const shared = "Claude Code, Claude Desktop, Cursor, Windsurf, Gemini CLI"
    expect(screen.getByRole("button", { name: new RegExp(`^${shared}`) })).toHaveAttribute("aria-expanded", "true")
    for (const name of ["Claude Code", "Claude Desktop", "Cursor", "Windsurf", "Gemini CLI"]) {
      expect(screen.getByText(name, { selector: "li > span" })).toBeVisible()
    }
    const codex = screen.getByRole("button", { name: /^Codex CLI/ })
    expect(codex).toHaveAttribute("aria-expanded", "false")
    expect(screen.getByRole("button", { name: /^VS Code/ })).toHaveAttribute("aria-expanded", "false")
    await user.click(codex)
    expect(codex).toHaveAttribute("aria-expanded", "true")
    await user.click(screen.getByRole("button", { name: "Copy config for Codex CLI" }))
    expect(writeText).toHaveBeenCalledWith(
      agentGroupSnippet(MCP_AGENT_GROUPS[2], DEFAULT_MCP_PORT, currentMcpContext())
    )
  })

  it("names no single agent outside the format list", () => {
    render(<ClaudeCodeTab />)
    expect(screen.getByText(/Works with any AI agent that supports MCP/)).toBeInTheDocument()
    expect(screen.queryByText(/Allow Claude Code/)).not.toBeInTheDocument()
  })
})
