// Human confirmation by MCP elicitation (design-system/foundations/Mcp.mdx, "Konfirmasi dan dry-run").
// A client without elicitation, or a declined or cancelled prompt, means DENIED. There is no parameter that skips it.
import { ToolError } from "./errors.ts"

/** The part of the MCP server that asks the user. */
export interface Elicitor {
  getClientCapabilities(): { elicitation?: unknown } | undefined
  elicitInput(params: {
    message: string
    requestedSchema: { type: "object"; properties: Record<string, { type: "boolean"; title: string }> }
  }): Promise<{ action: "accept" | "decline" | "cancel"; content?: Record<string, unknown> }>
}

/**
 * Asks the user to confirm an action. Resolves only when the user accepted.
 * @param server The MCP server (its low-level `server`).
 * @param message What will happen, with the count and the destination ("Move 12 photos to Good?").
 */
export const confirm = async (server: Elicitor, message: string): Promise<void> => {
  if (!server.getClientCapabilities()?.elicitation)
    throw new ToolError("DENIED", `This action needs your confirmation, but the client cannot ask: ${message}`)
  let answer
  try {
    answer = await server.elicitInput({
      message,
      requestedSchema: { type: "object", properties: { confirm: { type: "boolean", title: "Confirm" } } }
    })
  } catch {
    throw new ToolError("DENIED", "The confirmation could not be shown")
  }
  if (answer.action !== "accept" || answer.content?.confirm === false)
    throw new ToolError("DENIED", "The user did not confirm")
}
