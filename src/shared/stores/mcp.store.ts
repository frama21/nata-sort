import { create } from "zustand"

import { MCP_BRIDGE_PORTS } from "../../../design-system/lib/mcp-bridge"

/** Where the Claude Code bridge stands (design-system/components/SettingsDialog, "Claude Code"). */
export type McpStatus = "off" | "waiting" | "connected" | "other-tab"

export const DEFAULT_MCP_PORT = MCP_BRIDGE_PORTS["nata-sort"]
export const isMcpPort = (n: number) => Number.isInteger(n) && n >= 1024 && n <= 65535

const STORAGE_KEY = "nata.mcp"

interface McpState {
  /** Off by default; the app opens no connection while it is off. Saved per origin (localStorage). */
  enabled: boolean
  port: number
  status: McpStatus
  setEnabled: (enabled: boolean) => void
  setPort: (port: number) => void
  setStatus: (status: McpStatus) => void
}

const load = (): Pick<McpState, "enabled" | "port"> => {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null")
    if (typeof raw === "object" && raw !== null) {
      const r = raw as Record<string, unknown>
      return {
        enabled: r.enabled === true,
        port: isMcpPort(r.port as number) ? (r.port as number) : DEFAULT_MCP_PORT
      }
    }
  } catch {
    // Storage blocked or damaged: the defaults.
  }
  return { enabled: false, port: DEFAULT_MCP_PORT }
}

const save = (s: Pick<McpState, "enabled" | "port">) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ enabled: s.enabled, port: s.port }))
  } catch {
    // The choice then lasts for this session only.
  }
}

/** Settings for Claude Code (MCP) and the bridge's live status; the bridge itself is in `features/sorter/mcp`. */
export const useMcpStore = create<McpState>(set => ({
  ...load(),
  status: "off",
  setEnabled: enabled =>
    set(s => {
      save({ enabled, port: s.port })
      return { enabled }
    }),
  setPort: port =>
    set(s => {
      if (!isMcpPort(port)) return s
      save({ enabled: s.enabled, port })
      return { port }
    }),
  setStatus: status => set({ status })
}))
