// The wire protocol of the AI agent (MCP) bridge lives in design-system/lib; features reach it through here.
export { MCP_BRIDGE_PROTOCOL, parseServerMessage } from "../../../design-system/lib/mcp-bridge"
export type { McpCall, McpErrorCode } from "../../../design-system/lib/mcp-bridge"
