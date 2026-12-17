import type { FolderPort } from "@/core/ports"
// The tab's end of the AI agent (MCP) bridge (design-system/foundations/Mcp.mdx). Loaded only when the user turns the
// bridge on in Settings, so nothing here costs anything otherwise. It connects to the local MCP server over
// WebSocket, says hello with the open project, and runs the server's calls one at a time through `runCall`.
import {
  MCP_BRIDGE_PROTOCOL,
  parseServerMessage,
  type McpCall,
  type McpErrorCode
} from "../../../../design-system/lib/mcp-bridge"
import { version } from "../../../../package.json"
import type { McpStatus } from "@/shared/stores/mcp.store"
import { appendAudit } from "@/core/project"
import { compactParams, summarize } from "./audit"
import { McpFailure, runCall, type McpHost } from "./dispatch"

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

/** A message from the server larger than this is ignored (mirrors the server's own limit for the tab's messages). */
export const MAX_MESSAGE_CHARS = 2 * 1024 * 1024

const RETRY_MS = [1000, 2000, 5000, 10_000]
/** The server closes a second tab with this code. */
const ANOTHER_TAB = 4001

/**
 * Connects to the MCP server and keeps trying (with a growing pause) until stopped.
 * @param opts The port, the sorter and the callbacks.
 * @returns Handle to refresh the hello and to stop.
 */
export const startBridge = (opts: BridgeOptions): BridgeHandle => {
  let ws: WebSocket | null = null
  let stopped = false
  let connected = false
  let attempt = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let chain: Promise<unknown> = Promise.resolve()

  const send = (msg: unknown) => {
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg))
  }

  const hello = () => {
    const { projectName: name, projectId } = opts.host()
    send({
      type: "hello",
      protocol: MCP_BRIDGE_PROTOCOL,
      app: "nata-sort",
      version,
      project: name ? { id: projectId ?? name, name } : null
    })
  }

  const handle = async (call: McpCall) => {
    if (call.method === "ping") return send({ type: "result", id: call.id, ok: true, data: { pong: true } })
    const progress = (p: number, message?: string) =>
      send({
        type: "progress",
        id: call.id,
        progress: Math.min(1, Math.max(0, p)),
        ...(message ? { message } : {})
      })
    let error: { code: McpErrorCode; message: string } | null = null
    let data: unknown
    try {
      data = await runCall(opts.host(), call.method, call.params, progress)
      // A moment for React to show what the action changed before the next call reads the state.
      await new Promise(r => setTimeout(r, 30))
    } catch (err) {
      error =
        err instanceof McpFailure
          ? { code: err.code, message: err.message }
          : { code: "FAILED", message: err instanceof Error ? err.message : "Unknown error" }
    }
    // Logged before answering, so the log is complete as soon as the agent sees the result.
    const root = opts.root()
    if (root)
      await appendAudit(root, {
        at: new Date().toISOString(),
        tool: call.method,
        params: compactParams(call.params),
        ok: !error,
        ...(error ? { error: `${error.code}: ${error.message}` } : { summary: summarize(data) })
      })
    send(
      error ? { type: "result", id: call.id, ok: false, error } : { type: "result", id: call.id, ok: true, data }
    )
  }

  const schedule = () => {
    if (stopped) return
    timer = setTimeout(connect, RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)])
    attempt++
  }

  const connect = () => {
    if (stopped) return
    let socket: WebSocket
    try {
      socket = new WebSocket(`ws://127.0.0.1:${opts.port}`)
    } catch {
      opts.onStatus("waiting")
      schedule()
      return
    }
    ws = socket
    opts.onStatus("waiting")
    socket.onopen = () => hello()
    socket.onmessage = ev => {
      let call: McpCall | null = null
      if (typeof ev.data !== "string" || ev.data.length > MAX_MESSAGE_CHARS) return
      try {
        call = parseServerMessage(JSON.parse(String(ev.data)))
      } catch {
        // Not JSON: ignored, like any message that does not parse.
      }
      if (!call) return
      // The server only speaks to the tab it accepted, so its first call means "connected".
      if (!connected) {
        connected = true
        attempt = 0
        opts.onStatus("connected")
        opts.onConnected()
      }
      const c = call
      chain = chain.then(() => handle(c)).catch(err => console.warn("[MCP] call failed:", err))
    }
    socket.onclose = ev => {
      if (ws === socket) ws = null
      if (stopped) return
      const was = connected
      connected = false
      opts.onStatus(ev.code === ANOTHER_TAB ? "other-tab" : "waiting")
      if (was) opts.onDisconnected()
      if (ev.code === ANOTHER_TAB) attempt = RETRY_MS.length // look again slowly
      schedule()
    }
    socket.onerror = () => undefined // `close` follows and does the work
  }

  connect()

  return {
    hello,
    stop: () => {
      stopped = true
      clearTimeout(timer)
      const was = connected
      connected = false
      ws?.close()
      ws = null
      if (was) opts.onDisconnected()
    }
  }
}
