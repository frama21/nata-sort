// The WebSocket side of the bridge (design-system/foundations/Mcp.mdx): one tab at a time, one call at a time.
import { WebSocketServer, type WebSocket } from "ws"

import {
  MCP_BRIDGE_ORIGINS,
  MCP_BRIDGE_PORTS,
  MCP_BRIDGE_PROTOCOL,
  MCP_CALL_TIMEOUT_MS,
  parseTabMessage,
  type McpHello
} from "../design-system/lib/mcp-bridge.ts"
import { NO_TAB_MESSAGE, ToolError } from "./errors.ts"

/** The largest WebSocket message accepted from the tab (ws defaults to 100 MiB). A page of 1,000 photos is well under it. */
export const MAX_MESSAGE_BYTES = 2 * 1024 * 1024

export const DEFAULT_PORT = MCP_BRIDGE_PORTS["nata-sort"]

/**
 * The origins allowed to connect: the app's own list plus `NATA_MCP_ORIGINS` (comma separated, for tests).
 * @param env The environment.
 * @returns The allowed origins.
 */
export const allowedOrigins = (env: Record<string, string | undefined>): Set<string> =>
  new Set([
    ...MCP_BRIDGE_ORIGINS["nata-sort"],
    ...(env.NATA_MCP_ORIGINS ?? "")
      .split(",")
      .map(s => s.trim())
      .filter(Boolean)
  ])

interface Pending {
  resolve: (data: unknown) => void
  reject: (err: ToolError) => void
  timer: ReturnType<typeof setTimeout>
  onProgress?: (progress: number, message?: string) => void
}

export interface BridgeOptions {
  port: number
  origins: ReadonlySet<string>
  /** Per-call timeout in ms; any `progress` from the tab restarts it. */
  timeoutMs?: number
  log?: (line: string) => void
}

export class Bridge {
  private readonly opts: BridgeOptions
  private wss: WebSocketServer | null = null
  private ws: WebSocket | null = null
  private hello: McpHello | null = null
  private readonly pending = new Map<string, Pending>()
  private queue: Promise<unknown> = Promise.resolve()
  /** Why the bridge could not listen (e.g. another MCP server holds the port); null when it listens. */
  listenError: string | null = null

  constructor(opts: BridgeOptions) {
    this.opts = opts
  }

  private log(line: string) {
    this.opts.log?.(line)
  }

  /** @returns The connected tab's last `hello`, or null when no tab is connected. */
  get tab(): McpHello | null {
    return this.ws && this.hello ? this.hello : null
  }

  /** Starts listening on 127.0.0.1. A port in use is reported in `listenError`, not thrown: disk tools still work. */
  start(): Promise<void> {
    return new Promise(resolve => {
      const wss = new WebSocketServer({
        host: "127.0.0.1",
        port: this.opts.port,
        maxPayload: MAX_MESSAGE_BYTES,
        // A missing Origin (not a browser) or an unknown one is refused at the handshake.
        verifyClient: ({ origin }: { origin?: string }) => !!origin && this.opts.origins.has(origin)
      })
      wss.once("listening", () => {
        this.wss = wss
        this.log(`bridge listening on 127.0.0.1:${this.opts.port}`)
        resolve()
      })
      wss.on("error", err => {
        this.listenError = err.message
        this.log(`bridge could not listen: ${err.message}`)
        resolve()
      })
      wss.on("connection", ws => this.accept(ws))
    })
  }

  private accept(ws: WebSocket) {
    if (this.ws) {
      ws.on("error", () => undefined)
      ws.close(4001, "Another NATA tab is connected")
      return
    }
    this.ws = ws
    ws.on("error", () => undefined) // e.g. a message over the size limit: `close` follows, and an unhandled error would stop the server
    ws.on("message", raw => {
      let msg: ReturnType<typeof parseTabMessage> = null
      try {
        msg = parseTabMessage(JSON.parse((raw as Buffer).toString())) // the default `binaryType` hands over a Buffer
      } catch {
        // not JSON: ignored
      }
      if (msg) this.onMessage(ws, msg)
    })
    ws.on("close", () => {
      if (this.ws !== ws) return
      this.ws = null
      this.hello = null
      for (const [id, p] of this.pending) {
        clearTimeout(p.timer)
        p.reject(new ToolError("FAILED", "The NATA tab disconnected"))
        this.pending.delete(id)
      }
      this.log("tab disconnected")
    })
  }

  private onMessage(ws: WebSocket, msg: NonNullable<ReturnType<typeof parseTabMessage>>) {
    if (msg.type === "hello") {
      if (msg.protocol !== MCP_BRIDGE_PROTOCOL || msg.app !== "nata-sort") {
        ws.close(4002, "Unsupported protocol or app")
        return
      }
      const first = !this.hello
      this.hello = msg
      this.log(`tab hello: ${msg.project ? msg.project.name : "no project"}`)
      // The tab only counts itself connected once the server speaks to it (a second tab is closed instead).
      if (first) void this.rawCall("ping", {}).catch(() => undefined)
      return
    }
    const p = this.pending.get(msg.id)
    if (!p) return
    if (msg.type === "progress") {
      this.arm(msg.id, p)
      p.onProgress?.(msg.progress, msg.message)
      return
    }
    clearTimeout(p.timer)
    this.pending.delete(msg.id)
    if (msg.ok) p.resolve(msg.data)
    else p.reject(new ToolError(msg.error.code, msg.error.message))
  }

  private arm(id: string, p: Pending) {
    clearTimeout(p.timer)
    p.timer = setTimeout(() => {
      this.pending.delete(id)
      p.reject(new ToolError("FAILED", "NATA did not answer in time"))
    }, this.opts.timeoutMs ?? MCP_CALL_TIMEOUT_MS)
  }

  private rawCall(
    method: string,
    params: Record<string, unknown>,
    onProgress?: Pending["onProgress"]
  ): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const ws = this.ws
      if (!ws) return reject(new ToolError("NO_TAB", NO_TAB_MESSAGE))
      const id = crypto.randomUUID()
      const p: Pending = { resolve, reject, timer: undefined as never, onProgress }
      this.arm(id, p)
      this.pending.set(id, p)
      ws.send(JSON.stringify({ type: "call", id, method, params }))
    })
  }

  /**
   * Asks the tab to run one action. Calls run one at a time, in order.
   * @param method The tool name without prefix.
   * @param params The tool parameters.
   * @param onProgress Called with the tab's progress (0..1).
   * @returns The tab's answer.
   */
  call(method: string, params: Record<string, unknown>, onProgress?: Pending["onProgress"]): Promise<unknown> {
    if (!this.ws) return Promise.reject(new ToolError("NO_TAB", NO_TAB_MESSAGE))
    if (!this.hello?.project)
      return Promise.reject(new ToolError("NO_PROJECT", "NATA is connected but no project is open there"))
    const run = this.queue.then(() => this.rawCall(method, params, onProgress))
    this.queue = run.catch(() => undefined)
    return run
  }

  close(): Promise<void> {
    this.ws?.close()
    return new Promise(resolve => (this.wss ? this.wss.close(() => resolve()) : resolve()))
  }
}
