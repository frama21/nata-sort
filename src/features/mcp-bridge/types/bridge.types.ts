import type { FolderPort } from "@/core/ports"
import type { McpStatus } from "@/shared/stores/mcp.store"
import type { McpHost } from "./dispatch.types"

export interface BridgeOptions {
  port: number
  /** The sorter as it is now (read at each call, so it is never stale). */
  host: () => McpHost
  /** The project folder, for the audit log; null without a project. */
  root: () => FolderPort | null
  onStatus: (status: McpStatus) => void
  /** The server answered: an AI agent is connected. */
  onConnected: () => void
  /** A connection that was up has ended (not for a failed attempt). */
  onDisconnected: () => void
}

export interface BridgeHandle {
  /** Sends `hello` again: the open project changed. */
  hello: () => void
  stop: () => void
}
