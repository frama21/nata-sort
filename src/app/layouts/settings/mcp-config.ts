import { DEFAULT_MCP_PORT } from "@/shared/stores/mcp.store"

export interface McpConfigContext {
  /** `location.origin`: the app serves its MCP package at `/mcp` there, in dev and in production. */
  origin: string
}

/**
 * The config to paste into an agent, generated from the app's own address (no hand-written path).
 * `NATA_MCP_PORT` is added only when the port is not the default.
 * @param port The port set in Settings > MCP.
 * @param ctx Where the app runs.
 * @returns The JSON text.
 */
export const mcpConfigSnippet = (port: number, ctx: McpConfigContext) =>
  JSON.stringify(
    {
      mcpServers: {
        nata: {
          command: "npx",
          args: ["-y", `${ctx.origin}/mcp`],
          ...(port !== DEFAULT_MCP_PORT && { env: { NATA_MCP_PORT: String(port) } })
        }
      }
    },
    null,
    2
  )

/** One agent in a section of "Cara memakai per agent": its name and the key of its how-to sentence. */
export interface McpAgent {
  name: string
  howKey: string
}

/**
 * A section of "Cara memakai per agent" (design-system SettingsDialog): the agents that read the same config format,
 * the summary shown while it is closed, and the config to copy.
 */
export interface McpAgentGroup {
  id: string
  /** The format's name for the shared section, else the agent's config file. */
  summary: string
  agents: readonly McpAgent[]
  /** The config text, same server and port rule as {@link mcpConfigSnippet}. */
  snippet: (port: number, ctx: McpConfigContext) => string
}

const portEnv = (port: number) => (port !== DEFAULT_MCP_PORT ? { NATA_MCP_PORT: String(port) } : undefined)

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
    ],
    snippet: mcpConfigSnippet
  },
  {
    id: "vscode",
    summary: ".vscode/mcp.json",
    agents: [{ name: "VS Code", howKey: "settings.mcpAgentVscode" }],
    snippet: (port, ctx) =>
      JSON.stringify(
        {
          servers: {
            nata: { type: "stdio", command: "npx", args: ["-y", `${ctx.origin}/mcp`], env: portEnv(port) }
          }
        },
        null,
        2
      )
  },
  {
    id: "codex",
    summary: "~/.codex/config.toml",
    agents: [{ name: "Codex CLI", howKey: "settings.mcpAgentCodex" }],
    snippet: (port, ctx) => {
      const env = portEnv(port)
      return [
        "[mcp_servers.nata]",
        'command = "npx"',
        `args = ["-y", ${JSON.stringify(`${ctx.origin}/mcp`)}]`,
        ...(env ? [`env = { NATA_MCP_PORT = ${JSON.stringify(env.NATA_MCP_PORT)} }`] : [])
      ].join("\n")
    }
  }
]

/**
 * A section's title: its agents' names, comma separated.
 * @param group The section.
 * @returns The title.
 */
export const agentGroupTitle = (group: McpAgentGroup) => group.agents.map(a => a.name).join(", ")

/**
 * The context of this running app.
 * @returns This origin.
 */
export const currentMcpContext = (): McpConfigContext => ({ origin: location.origin })
