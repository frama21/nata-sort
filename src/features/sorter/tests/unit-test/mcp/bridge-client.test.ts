import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test"
import { advanceTimers } from "@/test/wait"
import { stubGlobal, unstubAllGlobals } from "@/test/globals"

import { MAX_MESSAGE_CHARS, startBridge, type BridgeOptions } from "../../../mcp/bridge.client"
import { AUDIT_LOG_MAX_LINES as LOG_MAX_LINES, appendAudit } from "@/core/project"
import { compactParams, summarize } from "../../../mcp/audit"
import { MemoryDirectoryHandle } from "@/test/global-mocks/file-system"

class FakeSocket {
  static all: FakeSocket[] = []
  static OPEN = 1
  readyState = 1
  sent: Record<string, unknown>[] = []
  onopen: (() => void) | null = null
  onmessage: ((e: { data: string }) => void) | null = null
  onclose: ((e: { code: number }) => void) | null = null
  onerror: (() => void) | null = null
  url: string
  constructor(url: string) {
    this.url = url
    FakeSocket.all.push(this)
  }
  send(data: string) {
    this.sent.push(JSON.parse(data))
  }
  close() {
    this.readyState = 3
  }
  // test helpers
  open() {
    this.onopen?.()
  }
  receive(msg: unknown) {
    this.onmessage?.({ data: typeof msg === "string" ? msg : JSON.stringify(msg) })
  }
  drop(code = 1006) {
    this.readyState = 3
    this.onclose?.({ code })
  }
}

const flush = async () => {
  for (let i = 0; i < 6; i++) await advanceTimers(40)
}

const host = {
  projectName: "Trip",
  projectId: "p1",
  photos: [{ key: "a.jpg" }],
  folders: [],
  sortedPhotos: {},
  catalogMarks: new Map(),
  catalogWritable: true,
  moveMode: "copy",
  canUndo: false,
  isLoading: false,
  sortingKeys: new Set(),
  collectionPlan: null,
  catalogAmbiguities: []
} as unknown as ReturnType<BridgeOptions["host"]>

describe("tab bridge client", () => {
  let events: string[]
  let root: MemoryDirectoryHandle
  const start = (over: Partial<BridgeOptions> = {}) =>
    startBridge({
      port: 41174,
      host: () => host,
      root: () => root.asHandle(),
      onStatus: s => events.push(`status:${s}`),
      onConnected: () => events.push("connected"),
      onDisconnected: () => events.push("disconnected"),
      ...over
    })

  beforeEach(() => {
    vi.useFakeTimers()
    FakeSocket.all = []
    events = []
    root = new MemoryDirectoryHandle("Trip")
    stubGlobal("WebSocket", FakeSocket)
  })
  afterEach(() => {
    vi.useRealTimers()
    unstubAllGlobals()
  })

  it("connects to the loopback port and says hello with the project", () => {
    start({ port: 41190 })
    const ws = FakeSocket.all[0]
    expect(ws.url).toBe("ws://127.0.0.1:41190")
    ws.open()
    expect(ws.sent[0]).toEqual({
      type: "hello",
      protocol: 1,
      app: "nata-sort",
      version: expect.any(String),
      project: { id: "p1", name: "Trip" }
    })
    expect(events).toEqual(["status:waiting"])
  })

  it("is connected only once the server speaks, and answers the first ping", async () => {
    start()
    const ws = FakeSocket.all[0]
    ws.open()
    ws.receive({ type: "call", id: "1", method: "ping", params: {} })
    await flush()
    expect(events).toEqual(["status:waiting", "status:connected", "connected"])
    expect(ws.sent.at(-1)).toEqual({ type: "result", id: "1", ok: true, data: { pong: true } })
  })

  it("ignores a server message over the size limit", async () => {
    start()
    const ws = FakeSocket.all[0]
    ws.open()
    ws.receive(
      JSON.stringify({ type: "call", id: "9", method: "ping", params: { pad: "x".repeat(MAX_MESSAGE_CHARS) } })
    )
    await flush()
    expect(events).not.toContain("connected")
    expect(ws.sent.filter(m => m.type === "result")).toEqual([])
  })

  it("runs a call, answers it, and writes one audit line", async () => {
    start()
    const ws = FakeSocket.all[0]
    ws.open()
    ws.receive({ type: "call", id: "2", method: "get_status", params: {} })
    await flush()
    const reply = ws.sent.find(m => m.id === "2")
    expect(reply).toMatchObject({ type: "result", ok: true, data: { project: "Trip", photos: 1 } })
    const log = (await root.files.get(".nata-sort-mcp-log.jsonl")!.text()).trim().split("\n")
    expect(log).toHaveLength(1)
    expect(JSON.parse(log[0])).toMatchObject({ tool: "get_status", ok: true, params: {} })
  })

  it("answers failures with the code and logs the error, not the content", async () => {
    start()
    const ws = FakeSocket.all[0]
    ws.open()
    ws.receive({ type: "call", id: "3", method: "sort_photos", params: { photos: ["a.jpg"], folder: "Nope" } })
    ws.receive({ type: "call", id: "4", method: "bogus", params: {} })
    await flush()
    expect(ws.sent.find(m => m.id === "3")).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } })
    expect(ws.sent.find(m => m.id === "4")).toMatchObject({ ok: false, error: { code: "INVALID" } })
    const lines = (await root.files.get(".nata-sort-mcp-log.jsonl")!.text())
      .trim()
      .split("\n")
      .map(l => JSON.parse(l))
    expect(lines.map(l => [l.tool, l.ok])).toEqual([
      ["sort_photos", false],
      ["bogus", false]
    ])
    expect(lines[0].error).toMatch(/^NOT_FOUND/)
  })

  it("ignores messages that are not valid calls", async () => {
    start()
    const ws = FakeSocket.all[0]
    ws.open()
    ws.receive("not json")
    ws.receive({ type: "call", id: "x", method: "Bad-Name", params: {} })
    ws.receive({ type: "call", id: "x", method: "undo", params: [] })
    await flush()
    expect(ws.sent).toHaveLength(1) // only the hello
    expect(events).toEqual(["status:waiting"])
  })

  it("tells a lost connection once, and reconnects without more notices", async () => {
    start()
    const first = FakeSocket.all[0]
    first.open()
    first.receive({ type: "call", id: "1", method: "ping", params: {} })
    await flush()
    first.drop()
    expect(events.filter(e => e === "disconnected")).toHaveLength(1)
    await advanceTimers(1100)
    const second = FakeSocket.all[1]
    expect(second).toBeDefined()
    second.drop() // the retry fails: no second notice
    await advanceTimers(2100)
    FakeSocket.all[2].drop()
    expect(events.filter(e => e === "disconnected")).toHaveLength(1)
    expect(events.filter(e => e === "connected")).toHaveLength(1)
  })

  it("shows 'other tab' for close code 4001 and looks again slowly", async () => {
    start()
    FakeSocket.all[0].open()
    FakeSocket.all[0].drop(4001)
    expect(events.at(-1)).toBe("status:other-tab")
    expect(events).not.toContain("connected")
    await advanceTimers(5000)
    expect(FakeSocket.all).toHaveLength(1)
    await advanceTimers(6000)
    expect(FakeSocket.all).toHaveLength(2)
  })

  it("stop closes the socket, stops retrying, and tells a connection that was up", async () => {
    const h = start()
    const ws = FakeSocket.all[0]
    ws.open()
    ws.receive({ type: "call", id: "1", method: "ping", params: {} })
    await flush()
    h.stop()
    expect(ws.readyState).toBe(3)
    expect(events.at(-1)).toBe("disconnected")
    await advanceTimers(60_000)
    expect(FakeSocket.all).toHaveLength(1)
  })

  it("sends hello again when the project changes", () => {
    const h = start()
    FakeSocket.all[0].open()
    h.hello()
    expect(FakeSocket.all[0].sent).toHaveLength(2)
  })
})

describe("tab bridge client: calls with progress, failures and a refused socket", () => {
  let root: MemoryDirectoryHandle
  const statuses: string[] = []
  const start = (hostOver: object = {}) =>
    startBridge({
      port: 41174,
      // descriptors, not values: a getter that throws must only fire when the call reads it
      host: () =>
        Object.defineProperties(Object.create(host), Object.getOwnPropertyDescriptors(hostOver)) as ReturnType<
          BridgeOptions["host"]
        >,
      root: () => root.asHandle(),
      onStatus: s => statuses.push(s),
      onConnected: () => {},
      onDisconnected: () => {}
    })

  beforeEach(() => {
    vi.useFakeTimers()
    FakeSocket.all = []
    statuses.length = 0
    root = new MemoryDirectoryHandle("Trip")
    stubGlobal("WebSocket", FakeSocket)
  })
  afterEach(() => {
    vi.useRealTimers()
    unstubAllGlobals()
  })

  it("reports a sort's progress between 0 and 1 with a message", async () => {
    start({
      folders: [{ id: "f1", name: "Good" }],
      sortPhotosTo: async (
        _keys: string[],
        _id: string,
        _mode: string,
        onProgress: (d: number, t: number) => void
      ) => {
        onProgress(1, 2)
        onProgress(5, 2) // more than total: clamped
        onProgress(-1, 2) // negative: clamped
        onProgress(0, 0) // nothing to do
        return { ok: 1, failed: 0 }
      }
    })
    const ws = FakeSocket.all[0]
    ws.open()
    ws.receive({ type: "call", id: "7", method: "sort_photos", params: { photos: ["a.jpg"], folder: "Good" } })
    await flush()
    expect(ws.sent.filter(m => m.type === "progress").map(m => [m.progress, m.message])).toEqual([
      [0.5, "1 of 2"],
      [1, "5 of 2"],
      [0, "-1 of 2"],
      [1, "0 of 0"]
    ])
    expect(ws.sent.find(m => m.id === "7" && m.type === "result")).toMatchObject({
      ok: true,
      data: { sorted: 1, failed: 0 }
    })
  })

  it("answers an unexpected error as FAILED with its message, or a generic one", async () => {
    const throwing = (value: unknown) => ({
      get photos(): never {
        throw value
      }
    })
    start(throwing(new Error("disk exploded")))
    const ws = FakeSocket.all[0]
    ws.open()
    ws.receive({ type: "call", id: "1", method: "get_status", params: {} })
    await flush()
    expect(ws.sent.find(m => m.id === "1")).toMatchObject({
      ok: false,
      error: { code: "FAILED", message: "disk exploded" }
    })

    FakeSocket.all = []
    start(throwing("just text"))
    const next = FakeSocket.all[0]
    next.open()
    next.receive({ type: "call", id: "2", method: "get_status", params: {} })
    await flush()
    expect(next.sent.find(m => m.id === "2")).toMatchObject({
      ok: false,
      error: { code: "FAILED", message: "Unknown error" }
    })
  })

  it("answers without a log when no project folder is open", async () => {
    startBridge({
      port: 41174,
      host: () => host,
      root: () => null,
      onStatus: () => {},
      onConnected: () => {},
      onDisconnected: () => {}
    })
    const ws = FakeSocket.all[0]
    ws.open()
    ws.receive({ type: "call", id: "1", method: "get_status", params: {} })
    await flush()
    expect(ws.sent.find(m => m.id === "1")).toMatchObject({ ok: true })
    expect(root.files.size).toBe(0)
  })

  it("keeps trying when the browser refuses to open the socket", async () => {
    let attempts = 0
    stubGlobal(
      "WebSocket",
      class {
        static OPEN = 1
        constructor() {
          attempts++
          throw new DOMException("blocked by CSP", "SecurityError")
        }
      }
    )
    const handle = start()
    expect(statuses).toEqual(["waiting"])
    await advanceTimers(1100)
    expect(attempts).toBe(2)
    handle.stop()
    await advanceTimers(60_000)
    expect(attempts).toBe(2)
  })
})

describe("audit log", () => {
  it("keeps the last 1,000 lines", async () => {
    const dir = new MemoryDirectoryHandle()
    for (let i = 0; i < LOG_MAX_LINES + 3; i++)
      await appendAudit(dir.asHandle(), { at: "t", tool: "undo", params: {}, ok: true, summary: String(i) })
    const lines = (await dir.files.get(".nata-sort-mcp-log.jsonl")!.text()).trim().split("\n")
    expect(lines).toHaveLength(LOG_MAX_LINES)
    expect(JSON.parse(lines[0]).summary).toBe("3")
  })
  it("never throws when the log cannot be written", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    const dir = {
      getFileHandle: async () => Promise.reject(new Error("read-only"))
    } as unknown as FileSystemDirectoryHandle
    await expect(appendAudit(dir, { at: "t", tool: "undo", params: {}, ok: true })).resolves.toBeUndefined()
  })
  it("shortens parameters and summaries", () => {
    expect(
      compactParams({
        photos: ["a", "b"],
        folder: "x".repeat(200),
        long: Array.from({ length: 40 }, (_, i) => `p${i}`)
      })
    ).toEqual({
      photos: ["a", "b"],
      folder: `${"x".repeat(80)}…`,
      long: { count: 40, first: ["p0", "p1", "p2", "p3", "p4"] }
    })
    expect(summarize({ total: 3, photos: [{ name: "a" }], nested: { a: 1 } })).toBe('{"total":3}')
    expect(summarize({ s: "y".repeat(300) }).length).toBe(120)
    expect(summarize("plain")).toBe("plain")
    expect(summarize(undefined)).toBe("")
    expect([compactParams(5), compactParams(null), compactParams(true)]).toEqual([5, null, true])
  })
})
