import { useClaudeBridge } from "../hooks"
import type { ClaudeBridgeProps } from "../types"

/**
 * The Claude Code bridge (Settings > MCP). Renders nothing. While the switch is off it does nothing at all:
 * the bridge code is not even downloaded and no connection is opened.
 * @param props The component props.
 * @param props.fs The sorter session the bridge acts on.
 * @returns Nothing.
 */
export const ClaudeBridge = ({ fs }: ClaudeBridgeProps) => {
  useClaudeBridge(fs)
  return null
}
