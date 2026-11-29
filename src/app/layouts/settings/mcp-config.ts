import { DEFAULT_MCP_PORT } from "@/shared/stores/mcp.store"

export interface McpConfigContext {
  /** True in `vite` dev: the server is run from the repo with Node. Otherwise it is fetched with npx. */
  dev: boolean
  /** `location.origin`, where the production build serves the server package. */
  origin: string
  /** Absolute path of the repo (dev only). */
  repoPath: string
}

/**
 * The config to paste into an agent, generated from the app's own address (no hand-written path).
 * `NATA_MCP_PORT` is added only when the port is not the default.
 * @param port The port set in Settings > MCP.
 * @param ctx Dev or production, and where the server is.
 * @returns The JSON text.
 */
export const mcpConfigSnippet = (port: number, ctx: McpConfigContext) =>
  JSON.stringify(
    {
      mcpServers: {
        nata: {
          ...(ctx.dev
            ? { command: "node", args: [`${ctx.repoPath}/mcp/server.ts`] }
            : { command: "npx", args: ["-y", `${ctx.origin}/mcp`] }),
          ...(port !== DEFAULT_MCP_PORT && { env: { NATA_MCP_PORT: String(port) } })
        }
      }
    },
    null,
    2
  )

/**
 * The context of this running app.
 * @returns Dev or production, this origin and the repo path.
 */
export const currentMcpContext = (): McpConfigContext => ({
  dev: import.meta.env.DEV,
  origin: location.origin,
  repoPath: __MCP_REPO_PATH__
})
