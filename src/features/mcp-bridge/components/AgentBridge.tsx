import { useAgentBridge } from "../hooks"
import type { AgentBridgeProps } from "../types"

/**
 * The AI agent bridge (Settings > MCP). Renders nothing. While the switch is off it does nothing at all:
 * the bridge code is not even downloaded and no connection is opened.
 * @param props The component props.
 * @param props.fs The sorter session the bridge acts on.
 * @returns Nothing.
 */
export const AgentBridge = ({ fs }: AgentBridgeProps) => {
  useAgentBridge(fs)
  return null
}
