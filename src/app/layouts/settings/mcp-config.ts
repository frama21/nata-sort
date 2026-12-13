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

/** A config format that differs from the `mcpServers` JSON above (design-system SettingsDialog, "Format agent lain"). */
export interface McpConfigFormat {
  /** The agent(s) that read this format: shown as the section title. */
  title: string
  /** Where the agent reads it: the section summary. */
  file: string
  /** The config text, same server and port rule as {@link mcpConfigSnippet}. */
  snippet: (port: number, ctx: McpConfigContext) => string
}

const portEnv = (port: number) => (port !== DEFAULT_MCP_PORT ? { NATA_MCP_PORT: String(port) } : undefined)

export const MCP_CONFIG_FORMATS: readonly McpConfigFormat[] = [
  {
    title: "VS Code",
    file: ".vscode/mcp.json",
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
    title: "Codex CLI",
    file: "~/.codex/config.toml",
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
 * The context of this running app.
 * @returns This origin.
 */
export const currentMcpContext = (): McpConfigContext => ({ origin: location.origin })
