import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { useMcpStore, DEFAULT_MCP_PORT } from "@/shared/stores/mcp.store"
import { useSettingsDialog } from "@/shared/stores/settings-dialog.store"
import { useStatusStore } from "@/shared/stores/status.store"

import { ClaudeCodeTab } from "../../layouts/settings/ClaudeCodeTab"
import { currentMcpContext, mcpConfigSnippet, type McpConfigContext } from "../../layouts/settings/mcp-config"
import { SettingsPanel } from "../../layouts/settings/SettingsPanel"

const PROD: McpConfigContext = { dev: false, origin: "https://nata.example", repoPath: "" }
const DEV: McpConfigContext = {
  dev: true,
  origin: "http://localhost:5174",
  repoPath: "/repo/nata-sort"
}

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

  it("production fetches the package from the app's address with npx; dev runs the repo's server with node", () => {
    expect(JSON.parse(mcpConfigSnippet(DEFAULT_MCP_PORT, PROD)).mcpServers.nata).toEqual({
      command: "npx",
      args: ["-y", "https://nata.example/mcp"]
    })
    expect(JSON.parse(mcpConfigSnippet(DEFAULT_MCP_PORT, DEV)).mcpServers.nata).toEqual({
      command: "node",
      args: ["/repo/nata-sort/mcp/server.ts"]
    })
  })

  it("shows the snippet for the current port", () => {
    useMcpStore.setState({ port: 45000 })
    render(<ClaudeCodeTab />)
    expect(screen.getByText(/NATA_MCP_PORT/)).toBeInTheDocument()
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
})
