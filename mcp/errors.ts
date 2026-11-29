import type { McpErrorCode } from "../design-system/lib/mcp-bridge.ts"

/** A failure with one of the bridge's fixed error codes (design-system/foundations/Mcp.mdx, "Protokol"). */
export class ToolError extends Error {
  code: McpErrorCode
  constructor(code: McpErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

export const NO_TAB_MESSAGE = "Open NATA, open the project, and turn on Settings > Claude Code"
