import "../../src/test/node-env.ts"
import { createServer, type AddressInfo } from "node:net"
import { afterEach, describe, expect, it } from "bun:test"
import { WebSocket } from "ws"

import { MCP_BRIDGE_ORIGINS } from "../../design-system/lib/mcp-bridge.ts"
import { allowedOrigins, Bridge, DEFAULT_PORT } from "../bridge.ts"

const ORIGIN = "http://localhost:5174"
const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const probe = createServer()
    probe.once("error", reject)
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as AddressInfo
      probe.close(() => resolve(port))
    })
  })
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

const open: (() => Promise<void> | void)[] = []
afterEach(async () => {
  for (const close of open.splice(0).reverse()) await close()
})

const start = async (log?: (line: string) => void) => {
  const port = await freePort()
  const bridge = new Bridge({ port, origins: new Set([ORIGIN]), timeoutMs: 300, log })
  await bridge.start()
  open.push(() => bridge.close())
  return { port, bridge }
}

const connect = async (port: number, hello: unknown) => {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`, { origin: ORIGIN })
  await new Promise<void>((resolve, reject) => {
    ws.once("open", () => resolve())
    ws.once("error", reject)
  })
  open.push(() => ws.close())
  ws.send(JSON.stringify(hello))
  return ws
}

const HELLO = { type: "hello", protocol: 1, app: "nata-sort", version: "1", project: { id: "p", name: "Trip" } }

describe("allowedOrigins", () => {
  it("is the app's own list plus the comma separated extras", () => {
    const own = [...MCP_BRIDGE_ORIGINS["nata-sort"]]
    expect([...allowedOrigins({})]).toEqual(own)
    expect([...allowedOrigins({ NATA_MCP_ORIGINS: " http://a.test , ,http://b.test," })]).toEqual([
      ...own,
      "http://a.test",
      "http://b.test"
    ])
  })

  it("has a default port", () => expect(DEFAULT_PORT).toBeGreaterThan(1023))
})

describe("Bridge", () => {
  it("reports a port that is already taken instead of throwing", async () => {
    const lines: string[] = []
    const first = await start()
    const second = new Bridge({ port: first.port, origins: new Set([ORIGIN]), log: line => lines.push(line) })
    await second.start()
    expect(second.listenError).toMatch(/EADDRINUSE|in use/i)
    expect(lines.at(-1)).toMatch(/^bridge could not listen/)
    expect(first.bridge.listenError).toBeNull()
    await second.close()
  })

  it("closes cleanly when it never listened", async () => {
    const bridge = new Bridge({ port: await freePort(), origins: new Set() })
    await bridge.close()
    expect(bridge.tab).toBeNull()
  })

  it("refuses calls without a tab, and without a project in the tab", async () => {
    const { port, bridge } = await start()
    await expect(bridge.call("get_status", {})).rejects.toMatchObject({ code: "NO_TAB" })
    await connect(port, { ...HELLO, project: null })
    await sleep(60)
    await expect(bridge.call("get_status", {})).rejects.toMatchObject({ code: "NO_PROJECT" })
  })

  it("closes a tab that speaks another protocol version or app", async () => {
    const { port, bridge } = await start()
    const ws = await connect(port, { ...HELLO, protocol: 99 })
    const closed = await new Promise<{ code: number; reason: string }>(resolve =>
      ws.on("close", (code, reason) => resolve({ code, reason: String(reason) }))
    )
    expect(closed).toEqual({ code: 4002, reason: "Unsupported protocol or app" })
    expect(bridge.tab).toBeNull()
  })

  it("ignores messages that are not JSON or not part of the protocol", async () => {
    const { port, bridge } = await start()
    const ws = await connect(port, HELLO)
    ws.send("not json at all")
    ws.send(JSON.stringify({ type: "result", id: "unknown", ok: true, data: 1 }))
    await sleep(60)
    expect(bridge.tab?.project?.name).toBe("Trip")
    expect(ws.readyState).toBe(WebSocket.OPEN)
  })

  it("fails the calls in flight when the tab goes away", async () => {
    const { port, bridge } = await start()
    const ws = await connect(port, HELLO)
    ws.on("message", raw => {
      const m = JSON.parse(String(raw)) as { id: string; method: string }
      if (m.method === "ping") ws.send(JSON.stringify({ type: "result", id: m.id, ok: true, data: {} }))
      else setTimeout(() => ws.close(), 10) // never answers the call itself
    })
    await sleep(60)
    await expect(bridge.call("list_folders", {})).rejects.toMatchObject({
      code: "FAILED",
      message: "The NATA tab disconnected"
    })
    await sleep(30)
    expect(bridge.tab).toBeNull()
  })

  it("forwards the tab's progress to the caller", async () => {
    const { port, bridge } = await start()
    const ws = await connect(port, HELLO)
    ws.on("message", raw => {
      const m = JSON.parse(String(raw)) as { id: string; method: string }
      if (m.method === "ping") return ws.send(JSON.stringify({ type: "result", id: m.id, ok: true, data: {} }))
      ws.send(JSON.stringify({ type: "progress", id: m.id, progress: 0.5, message: "half" }))
      ws.send(JSON.stringify({ type: "result", id: m.id, ok: true, data: "done" }))
    })
    await sleep(60)
    const seen: [number, string | undefined][] = []
    expect(await bridge.call("sort_photos", {}, (p, message) => seen.push([p, message]))).toBe("done")
    expect(seen).toEqual([[0.5, "half"]])
  })
})
