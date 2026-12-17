// mcp/server.ts is the stdio entry point: importing it starts the bridge and the MCP server on this process's stdio.
import "../../src/test/node-env.ts"
import { createServer, type AddressInfo } from "node:net"
import { PassThrough } from "node:stream"
import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test"
import { WebSocket } from "ws"

import { MCP_BRIDGE_ORIGINS } from "../../design-system/lib/mcp-bridge.ts"
import { stubGetter } from "../../src/test/globals.ts"
import { resetModules } from "../../src/test/modules.ts"

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const probe = createServer()
    probe.once("error", reject)
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as AddressInfo
      probe.close(() => resolve(port))
    })
  })

// The module registry keeps a module that threw, and one that ran: a query string gives each test its own copy.
let copies = 0
const load = () => import(`../server.ts?copy=${++copies}`)

const ENV_KEYS = ["NATA_MCP_PORT", "MCP_CALL_TIMEOUT_MS"] as const
const saved = Object.fromEntries(ENV_KEYS.map(k => [k, process.env[k]]))
beforeEach(() => {
  resetModules()
  vi.spyOn(console, "error").mockImplementation(() => {})
})
afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k]
    else process.env[k] = saved[k]
  }
})

describe("mcp/server.ts", () => {
  it("refuses a port outside 1024-65535 and exits with 1", async () => {
    process.env.NATA_MCP_PORT = "80"
    const exit = vi.spyOn(process, "exit").mockImplementation(((code: number) => {
      throw new Error(`exit ${code}`)
    }) as never)
    await expect(load()).rejects.toThrow("exit 1")
    expect(exit).toHaveBeenCalledWith(1)
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('NATA_MCP_PORT must be 1024-65535, got "80"')
    )
  })

  it("listens on the configured port and shuts the bridge down when stdin closes", async () => {
    const port = await freePort()
    process.env.NATA_MCP_PORT = String(port)
    process.env.MCP_CALL_TIMEOUT_MS = "500"
    // The real stdin may already be closed (a test worker has none): which would stop the server before the test looks.
    const stdin = new PassThrough()
    stubGetter(process, "stdin", () => stdin)
    const exited = new Promise<number | undefined>(resolve =>
      vi.spyOn(process, "exit").mockImplementation(((code?: number) => resolve(code)) as never)
    )
    await load()

    const ws = new WebSocket(`ws://127.0.0.1:${port}`, { origin: MCP_BRIDGE_ORIGINS["nata-sort"][0] })
    await new Promise<void>((resolve, reject) => {
      ws.once("open", () => resolve())
      ws.once("error", reject)
    })
    ws.on("error", () => undefined)
    await new Promise<void>(resolve => {
      ws.once("close", () => resolve())
      ws.close()
    })
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("[nata-mcp] bridge listening"))

    stdin.emit("close")
    expect(await exited).toBe(0)
  })
})
