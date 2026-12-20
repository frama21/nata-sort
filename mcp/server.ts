#!/usr/bin/env node
// NATA's MCP server (design-system/foundations/Mcp.mdx). Run: `node mcp/server.ts` (stdio). Stdout is the
// protocol; everything we say goes to stderr.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"

import { allowedOrigins, Bridge, DEFAULT_PORT } from "./bridge.ts"
import { registerTools } from "./tools/register.ts"

const port = Number(process.env.NATA_MCP_PORT ?? DEFAULT_PORT)
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  console.error(`[nata-mcp] NATA_MCP_PORT must be 1024-65535, got "${process.env.NATA_MCP_PORT}"`)
  process.exit(1)
}

const bridge = new Bridge({
  port,
  origins: allowedOrigins(process.env),
  timeoutMs: process.env.MCP_CALL_TIMEOUT_MS ? Number(process.env.MCP_CALL_TIMEOUT_MS) : undefined,
  log: line => console.error(`[nata-mcp] ${line}`)
})
await bridge.start()

const server = new McpServer({ name: "nata", version: "1.0.0" })
registerTools(server, { bridge, elicitor: server.server, lastDisk: { project: null } })
await server.connect(new StdioServerTransport())

const stop = () => void bridge.close().finally(() => process.exit(0))
process.on("SIGINT", stop)
process.on("SIGTERM", stop)
process.stdin.on("close", stop)
