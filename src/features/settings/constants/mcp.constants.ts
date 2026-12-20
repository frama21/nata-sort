import type { McpStatus } from "@/shared/stores/mcp.store"
import type { McpAgentGroup, McpStatusView } from "../types"

export const MCP_STATUS: Record<McpStatus, McpStatusView> = {
  off: { key: "settings.claudeOff", tone: "text-muted-foreground" },
  waiting: { key: "settings.claudeWaiting", tone: "text-foreground" },
  connected: { key: "settings.claudeConnected", tone: "text-success" },
  "other-tab": { key: "settings.claudeOtherTab", tone: "text-warning" }
}

/** One section per config format, in the design system's order; the first starts open. */
export const MCP_AGENT_GROUPS: readonly McpAgentGroup[] = [
  {
    id: "mcp-servers",
    summary: "mcpServers",
    agents: [
      { name: "Claude Code", howKey: "settings.mcpAgentClaudeCode" },
      { name: "Claude Desktop", howKey: "settings.mcpAgentClaudeDesktop" },
      { name: "Cursor", howKey: "settings.mcpAgentCursor" },
      { name: "Windsurf", howKey: "settings.mcpAgentWindsurf" },
      { name: "Gemini CLI", howKey: "settings.mcpAgentGeminiCli" }
    ]
  },
  {
    id: "vscode",
    summary: ".vscode/mcp.json",
    agents: [{ name: "VS Code", howKey: "settings.mcpAgentVscode" }]
  },
  {
    id: "codex",
    summary: "~/.codex/config.toml",
    agents: [{ name: "Codex CLI", howKey: "settings.mcpAgentCodex" }]
  }
]
