import { DEFAULT_MCP_PORT } from "@/shared/stores/mcp.store"
import type { McpAgentGroup, McpConfigContext } from "../types"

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

const portEnv = (port: number) => (port !== DEFAULT_MCP_PORT ? { NATA_MCP_PORT: String(port) } : undefined)

const vscodeSnippet = (port: number, ctx: McpConfigContext) =>
  JSON.stringify(
    {
      servers: {
        nata: { type: "stdio", command: "npx", args: ["-y", `${ctx.origin}/mcp`], env: portEnv(port) }
      }
    },
    null,
    2
  )

const codexSnippet = (port: number, ctx: McpConfigContext) => {
  const env = portEnv(port)
  const url = JSON.stringify(`${ctx.origin}/mcp`)
  return [
    "[mcp_servers.nata]",
    'command = "npx"',
    `args = ["-y", ${url}]`,
    ...(env ? [`env = { NATA_MCP_PORT = ${JSON.stringify(env.NATA_MCP_PORT)} }`] : [])
  ].join("\n")
}

/**
 * The config text of a section, same server and port rule as {@link mcpConfigSnippet}.
 * @param group The section.
 * @param port The port set in Settings > MCP.
 * @param ctx Where the app runs.
 * @returns The config to copy: VS Code's `servers` JSON, Codex's TOML, else the shared `mcpServers` JSON.
 */
export const agentGroupSnippet = (group: McpAgentGroup, port: number, ctx: McpConfigContext) => {
  switch (group.id) {
    case "vscode":
      return vscodeSnippet(port, ctx)
    case "codex":
      return codexSnippet(port, ctx)
    default:
      return mcpConfigSnippet(port, ctx)
  }
}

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
