import type { McpErrorCode } from "@/shared/lib/mcp-bridge-protocol"

/** A call that failed with one of the bridge's error codes. */
export class McpFailure extends Error {
  code: McpErrorCode
  constructor(code: McpErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

/**
 * The failure for a parameter that does not pass its check.
 * @param message What is wrong.
 * @returns An `INVALID` failure.
 */
export const bad = (message: string) => new McpFailure("INVALID", message)
