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

/**
 * The context of this running app.
 * @returns This origin.
 */
export const currentMcpContext = (): McpConfigContext => ({ origin: location.origin })
