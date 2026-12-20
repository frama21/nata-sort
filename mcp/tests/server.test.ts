// The server end to end in one process: a real Bridge and the real tools, an SDK client over an in-memory
// transport (with or without elicitation), and a fake tab that speaks the bridge protocol over a WebSocket.
import "../../src/test/node-env.ts"
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { createServer, type AddressInfo } from "node:net"
import { join } from "node:path"
import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { ElicitRequestSchema } from "@modelcontextprotocol/sdk/types.js"
import { WebSocket } from "ws"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"

import { Bridge, MAX_MESSAGE_BYTES } from "../bridge.ts"
import { registerTools } from "../tools/register.ts"

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const probe = createServer()
    probe.once("error", reject)
    probe.listen(0, "127.0.0.1", () => {
      const { port: free } = probe.address() as AddressInfo
      probe.close(() => resolve(free))
    })
  })

const ORIGIN = "http://localhost:5174"
let port = 0
let bridge: Bridge
let client: Client
let server: McpServer
let calls: { method: string; params: Record<string, unknown> }[]
let handler: (method: string, params: Record<string, unknown>, send: (m: unknown) => void, id: string) => unknown
const cleanup: (() => Promise<void> | void)[] = []

const startTab = async (
  project: { id: string; name: string } | null = { id: "p1", name: "Trip" },
  origin = ORIGIN
) => {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`, { origin })
  await new Promise<void>((res, rej) => {
    ws.once("open", () => res())
    ws.once("error", rej)
  })
  ws.on("message", raw => {
    const m = JSON.parse(String(raw)) as { id: string; method: string; params: Record<string, unknown> }
    if (m.method === "ping")
      return ws.send(JSON.stringify({ type: "result", id: m.id, ok: true, data: { pong: true } }))
    calls.push({ method: m.method, params: m.params })
    const send = (x: unknown) => ws.send(JSON.stringify(x))
    const data = handler(m.method, m.params, send, m.id)
    if (data !== undefined) send({ type: "result", id: m.id, ok: true, data })
  })
  ws.send(JSON.stringify({ type: "hello", protocol: 1, app: "nata-sort", version: "9.9.9", project }))
  cleanup.push(() => ws.close())
  await new Promise(r => setTimeout(r, 80))
  return ws
}

const connectClient = async (answer?: "accept" | "decline" | "cancel") => {
  client = new Client({ name: "t", version: "1" }, { capabilities: answer ? { elicitation: {} } : {} })
  const asked: string[] = []
  if (answer)
    client.setRequestHandler(ElicitRequestSchema, req => {
      asked.push(req.params.message)
      return { action: answer, ...(answer === "accept" ? { content: { confirm: true } } : {}) }
    })
  const [a, b] = InMemoryTransport.createLinkedPair()
  await Promise.all([server.connect(a), client.connect(b)])
  return asked
}

const call = async (name: string, args: Record<string, unknown> = {}) => {
  const r = (await client.callTool({ name, arguments: args })) as {
    isError?: boolean
    content: { text: string }[]
  }
  return {
    error: r.isError ? r.content[0].text : null,
    data: r.isError ? null : (JSON.parse(r.content[0].text) as Record<string, unknown>)
  }
}

beforeEach(async () => {
  port = await freePort() // not a fixed range: other apps' tests and servers bind loopback ports at the same time
  calls = []
  handler = () => ({})
  bridge = new Bridge({ port, origins: new Set([ORIGIN]), timeoutMs: 400 })
  await bridge.start()
  server = new McpServer({ name: "nata", version: "t" })
  registerTools(server, { bridge, elicitor: server.server, lastDisk: { project: null } })
})
afterEach(async () => {
  for (const c of cleanup.splice(0)) await c()
  await client?.close().catch(() => undefined)
  await server.close().catch(() => undefined)
  await bridge.close()
})

const plan = (n: number, mode: "copy" | "cut" = "copy") => ({
  folder: "Good",
  mode,
  matched: n,
  already_in_folder: 0,
  will_sort: n,
  names: Array.from({ length: n }, (_, i) => `p${i}.jpg`)
})

describe("without a tab", () => {
  it("answers NO_TAB with how to turn it on", async () => {
    await connectClient()
    const r = await call("sort_photos", { photos: ["a.jpg"], folder: "Good" })
    expect(r.error).toBe("NO_TAB: Open NATA, open the project, and turn on Settings > MCP")
    expect((await call("undo")).error).toMatch(/^NO_TAB/)
    expect((await call("list_photos")).error).toMatch(/^NO_TAB/)
    expect((await call("get_status")).data?.bridge).toEqual({ connected: false })
  })

  it("reads and marks a project on disk, and logs the write", async () => {
    const dir = await mkdtemp(join(tmpdir(), "nata-srv-"))
    cleanup.push(() => rm(dir, { recursive: true, force: true }))
    await mkdir(join(dir, "Keep"))
    await writeFile(join(dir, "a.jpg"), "aaaa")
    await writeFile(join(dir, "b.jpg"), "bbbb")
    await connectClient()
    expect((await call("list_photos", { project_path: dir })).data).toMatchObject({
      total: 2,
      photos: [{ name: "a.jpg" }, { name: "b.jpg" }]
    })
    expect(
      (await call("set_marks", { project_path: dir, photos: ["a.jpg"], rating: 5, flag: "pick" })).data
    ).toMatchObject({ updated: 1 })
    expect((await call("list_photos", { project_path: dir, min_rating: 4 })).data?.photos).toEqual([
      { name: "a.jpg", rating: 5, flag: "pick" }
    ])
    expect((await call("set_marks", { project_path: dir, photos: ["a.jpg"] })).error).toMatch(/^INVALID/)
    const log = (await readFile(join(dir, ".nata-sort-mcp-log.jsonl"), "utf8")).trim().split("\n")
    expect(JSON.parse(log[0])).toMatchObject({ tool: "set_marks", ok: true })
    // a sort is never done without a tab
    expect((await call("sort_photos", { photos: ["a.jpg"], folder: "Keep", project_path: dir })).error).toMatch(
      /^NO_TAB/
    )
  })
})

describe("bridge", () => {
  it("refuses an unknown or missing Origin and a second tab", async () => {
    await expect(startTab(null, "https://evil.example")).rejects.toBeTruthy()
    const first = await startTab()
    expect(bridge.tab?.project?.name).toBe("Trip")
    const second = new WebSocket(`ws://127.0.0.1:${port}`, { origin: ORIGIN })
    const closed = await new Promise<{ code: number; reason: string }>(res =>
      second.on("close", (code, reason) => res({ code, reason: String(reason) }))
    )
    expect(closed).toEqual({ code: 4001, reason: "Another NATA tab is connected" })
    expect(first.readyState).toBe(WebSocket.OPEN)
    const noOrigin = new WebSocket(`ws://127.0.0.1:${port}`)
    await expect(new Promise((_, rej) => noOrigin.on("error", rej))).rejects.toBeTruthy()
  })

  it("closes a tab that sends a message over the size limit", async () => {
    const ws = await startTab()
    const closed = new Promise<number>(res => ws.on("close", code => res(code)))
    ws.send("x".repeat(MAX_MESSAGE_BYTES + 1))
    expect(await closed).toBe(1009)
  })

  it("is NO_PROJECT with a tab that has no project, and NO_TAB again when the tab goes", async () => {
    await connectClient()
    const ws = await startTab(null)
    expect((await call("undo")).error).toMatch(/^NO_PROJECT/)
    ws.close()
    await new Promise(r => setTimeout(r, 80))
    expect((await call("undo")).error).toMatch(/^NO_TAB/)
  })

  it("runs calls one at a time, in order", async () => {
    let active = 0
    let max = 0
    handler = (_m, _p, send, id) => {
      active++
      max = Math.max(max, active)
      setTimeout(() => {
        active--
        send({ type: "result", id, ok: true, data: { folders: [] } })
      }, 30)
      return undefined
    }
    await connectClient()
    await startTab()
    await Promise.all([call("list_folders"), call("list_folders"), call("list_folders")])
    expect(max).toBe(1)
    expect(calls).toHaveLength(3)
  })

  it("times out a silent tab, but progress keeps a long call alive", async () => {
    await connectClient()
    await startTab()
    handler = () => undefined
    expect((await call("list_folders")).error).toBe("FAILED: NATA did not answer in time")
    handler = (_m, _p, send, id) => {
      let n = 0
      const t = setInterval(() => {
        send({ type: "progress", id, progress: ++n / 4 })
        if (n === 4) {
          clearInterval(t)
          send({ type: "result", id, ok: true, data: { folders: [] } })
        }
      }, 250)
      return undefined
    }
    expect((await call("list_folders")).error).toBeNull() // 1 s in all, each gap shorter than the 400 ms limit
  })

  it("passes the tab's error codes through", async () => {
    await connectClient()
    await startTab()
    handler = (_m, _p, send, id) => {
      send({ type: "result", id, ok: false, error: { code: "BUSY", message: "A dialog is open" } })
      return undefined
    }
    expect((await call("create_folder", { name: "X" })).error).toBe("BUSY: A dialog is open")
  })
})

describe("confirmation", () => {
  beforeEach(() => {
    handler = (m, p) =>
      m === "plan_sort"
        ? plan(Number(p.n ?? 3), p.mode as "copy" | "cut")
        : m === "sort_photos"
          ? { sorted: (p.photos as string[]).length }
          : m === "delete_folder"
            ? { name: "Good", photos: 4 }
            : { ok: true }
  })
  const sortArgs = { photos: ["a.jpg", "b.jpg", "c.jpg"], folder: "Good" }

  it("copies up to 20 photos without asking", async () => {
    const asked = await connectClient("decline")
    await startTab()
    expect((await call("sort_photos", sortArgs)).data).toEqual({ sorted: 3 })
    expect(asked).toEqual([])
  })

  it("asks for Cut, names count and destination, and sorts exactly the planned names when accepted", async () => {
    handler = (m, p) =>
      m === "plan_sort"
        ? plan(12, "cut")
        : m === "sort_photos"
          ? { sorted: (p.photos as string[]).length, mode: p.mode }
          : {}
    const asked = await connectClient("accept")
    await startTab()
    expect((await call("sort_photos", { where: { min_rating: 4 }, folder: "Good" })).data).toEqual({
      sorted: 12,
      mode: "cut"
    })
    expect(asked).toEqual(["Move 12 photos to Good?"])
    expect(calls.map(c => c.method)).toEqual(["plan_sort", "sort_photos"])
    expect(calls[1].params.photos).toHaveLength(12)
  })

  it("asks above 20 photos even for Copy", async () => {
    handler = (m, p) =>
      m === "plan_sort" ? plan(21) : m === "sort_photos" ? { sorted: (p.photos as string[]).length } : {}
    const asked = await connectClient("accept")
    await startTab()
    await call("sort_photos", sortArgs)
    expect(asked).toEqual(["Copy 21 photos to Good?"])
  })

  it.each(["decline", "cancel"] as const)("%s: DENIED and nothing is sent to the tab", async answer => {
    handler = m => (m === "plan_sort" ? plan(12, "cut") : { sorted: 12 })
    const asked = await connectClient(answer)
    await startTab()
    expect((await call("sort_photos", sortArgs)).error).toMatch(/^DENIED/)
    expect(asked).toHaveLength(1)
    expect(calls.map(c => c.method)).toEqual(["plan_sort"])
  })

  it("a client without elicitation is DENIED, and no parameter skips it", async () => {
    handler = m => (m === "plan_sort" ? plan(12, "cut") : { sorted: 12 })
    await connectClient()
    await startTab()
    expect((await call("sort_photos", { ...sortArgs, confirm: true, force: true, mode: "cut" })).error).toMatch(
      /^DENIED/
    )
    expect(calls.map(c => c.method)).toEqual(["plan_sort"])
  })

  it("delete_folder asks with the photo count; declining leaves it", async () => {
    const declined = await connectClient("decline")
    await startTab()
    expect((await call("delete_folder", { name: "Good" })).error).toMatch(/^DENIED/)
    expect(declined[0]).toMatch(/Delete the folder Good\? It holds 4 photos/)
    expect(calls.map(c => [c.method, c.params.dry_run])).toEqual([["delete_folder", true]])
    await client.close()
    await connectClient("accept")
    expect((await call("delete_folder", { name: "Good" })).error).toBeNull()
    expect(calls.at(-1)).toEqual({ method: "delete_folder", params: { name: "Good" } })
  })

  it("set_move_mode to cut asks, copy does not", async () => {
    const asked = await connectClient("decline")
    await startTab()
    expect((await call("set_move_mode", { mode: "copy" })).error).toBeNull()
    expect((await call("set_move_mode", { mode: "cut" })).error).toMatch(/^DENIED/)
    expect(asked).toHaveLength(1)
  })

  it("plan_sort never asks and never changes anything", async () => {
    const asked = await connectClient("decline")
    await startTab()
    const r = await call("plan_sort", { photos: ["a.jpg"], folder: "Good", mode: "cut" })
    expect(r.data).toMatchObject({ needs_confirmation: true, will_sort: 3 })
    expect(asked).toEqual([])
    expect(calls.map(c => c.method)).toEqual(["plan_sort"])
  })

  it("needs photos or where, not both", async () => {
    await connectClient("accept")
    await startTab()
    expect((await call("sort_photos", { folder: "Good" })).error).toMatch(/^INVALID/)
    expect(
      (await call("sort_photos", { folder: "Good", photos: ["a"], where: { unsorted: true } })).error
    ).toMatch(/^INVALID/)
  })
})

describe("reads through the tab", () => {
  it("get_status adds the tab's own answer to the bridge state", async () => {
    handler = () => ({ project: "Trip", photos: 4 })
    await connectClient()
    await startTab()
    expect((await call("get_status")).data).toEqual({
      tab_connected: true,
      bridge: { connected: true, app_version: "9.9.9", project: "Trip" },
      source: "tab",
      project: "Trip",
      photos: 4
    })
    // the folder name of the open project selects the tab too
    expect((await call("get_status", { project_path: "/anywhere/Trip" })).data?.source).toBe("tab")
  })

  it("passes list_photos and set_marks on without the project_path", async () => {
    handler = () => ({ total: 0 })
    await connectClient()
    await startTab()
    await call("list_photos", { project_path: "/x/Trip", min_rating: 2 })
    await call("set_marks", { project_path: "/x/Trip", photos: ["a.jpg"], rating: 3 })
    expect(calls).toEqual([
      { method: "list_photos", params: { min_rating: 2 } },
      { method: "set_marks", params: { photos: ["a.jpg"], rating: 3 } }
    ])
  })

  it("reads another folder from disk even while a tab is open", async () => {
    const dir = await mkdtemp(join(tmpdir(), "nata-srv-"))
    cleanup.push(() => rm(dir, { recursive: true, force: true }))
    await writeFile(join(dir, "a.jpg"), "aaaa")
    await connectClient()
    await startTab()
    const status = (await call("get_status", { project_path: dir })).data
    expect(status).toMatchObject({ tab_connected: true, source: "disk", photos: 1, sorted: 0, unsorted: 1 })
    expect(calls).toEqual([])
  })
})

describe("reads from disk", () => {
  let dir: string
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "nata-srv-"))
    cleanup.push(() => rm(dir, { recursive: true, force: true }))
    await writeFile(join(dir, "a.jpg"), "aaaa")
    await writeFile(join(dir, "b.jpg"), "bbbb")
    await writeFile(
      join(dir, ".nata-sort-db.json"),
      JSON.stringify({
        version: "2.0",
        folders: [
          { id: "f1", name: "Keep", shortcut: "1", color: "red", createdAt: 1 },
          { id: "f2", name: "Maybe", shortcut: null, color: "blue", createdAt: 2 }
        ],
        sortedPhotos: { "a.jpg": "f1" },
        moveMode: "copy",
        currentIndex: 0,
        operations: [],
        stats: {},
        timestamp: 1
      })
    )
  })

  it("get_status counts the project folder", async () => {
    await connectClient()
    expect((await call("get_status", { project_path: dir })).data).toMatchObject({
      tab_connected: false,
      bridge: { connected: false },
      source: "disk",
      photos: 2,
      sorted: 1,
      unsorted: 1,
      folders: 2,
      move_mode: "copy"
    })
  })

  it("list_folders pages the sort folders", async () => {
    await connectClient()
    expect((await call("list_folders", { project_path: dir, limit: 1, offset: 1 })).data).toEqual({
      source: "disk",
      total: 2,
      offset: 1,
      folders: [{ name: "Maybe", photos: 0 }]
    })
    expect((await call("list_folders", { project_path: dir })).data?.folders).toEqual([
      { name: "Keep", photos: 1 },
      { name: "Maybe", photos: 0 }
    ])
  })

  it("filters list_photos by folder, label and flag", async () => {
    await connectClient()
    await call("set_marks", { project_path: dir, photos: ["b.jpg"], label: "blue", flag: "reject" })
    const names = async (args: Record<string, unknown>) => {
      const { data } = await call("list_photos", { project_path: dir, ...args })
      return (data!.photos as { name: string }[]).map(p => p.name)
    }
    expect(await names({ folder: "keep" })).toEqual(["a.jpg"])
    expect(await names({ unsorted: true })).toEqual(["b.jpg"])
    expect(await names({ label: "blue" })).toEqual(["b.jpg"])
    expect(await names({ flag: "reject" })).toEqual(["b.jpg"])
    expect(await names({ flag: "none" })).toEqual(["a.jpg"])
  })

  it("sets a hex label on disk, lists it as stored, filters it by custom, and rejects a non-canonical hex", async () => {
    await connectClient()
    expect((await call("set_marks", { project_path: dir, photos: ["b.jpg"], label: "#14b8a6" })).error).toBeNull()
    const names = async (args: Record<string, unknown>) => {
      const { data } = await call("list_photos", { project_path: dir, ...args })
      return (data!.photos as { name: string; label?: string }[]).map(p => `${p.name}:${p.label ?? ""}`)
    }
    expect(await names({ label: "custom" })).toEqual(["b.jpg:#14b8a6"])
    expect(await names({ label: "red" })).toEqual([])
    const before = await readFile(join(dir, ".creative-suite.json"), "utf8")
    expect((await call("set_marks", { project_path: dir, photos: ["b.jpg"], label: "#14B8A6" })).error).toMatch(
      /hex/
    )
    expect(await readFile(join(dir, ".creative-suite.json"), "utf8")).toBe(before)
    expect(JSON.parse(before).schemaVersion).toBe(2)
    expect((await call("set_marks", { project_path: dir, photos: ["b.jpg"], label: "none" })).error).toBeNull()
  })

  it("answers NO_PROJECT without a source: a tab with no project, or no tab at all", async () => {
    await connectClient()
    expect((await call("list_folders")).error).toMatch(/^NO_TAB/)
    expect((await call("get_status")).data).toMatchObject({ tab_connected: false, hint: expect.any(String) })
    await startTab(null)
    expect((await call("list_folders")).error).toMatch(/^NO_PROJECT/)
    expect((await call("set_marks", { photos: ["a.jpg"], rating: 1 })).error).toMatch(/^NO_PROJECT/)
  })

  it("reports a failed audit log but still marks the photos", async () => {
    await mkdir(join(dir, ".nata-sort-mcp-log.jsonl")) // a folder where the log should be
    await connectClient()
    const r = await call("set_marks", { project_path: dir, photos: ["a.jpg"], rating: 2 })
    expect(r.data).toMatchObject({ updated: 1 })
  })

  it("exposes the project last read from disk as a resource", async () => {
    await connectClient()
    await call("list_photos", { project_path: dir })
    const res = await client.readResource({ uri: "nata://project" })
    expect(JSON.parse(String((res.contents[0] as { text: string }).text))).toMatchObject({
      source: "disk",
      photos: 2
    })
  })
})

describe("the tool wrapper, the resource and the prompts", () => {
  it("reports a plain error (not a ToolError) as FAILED with its message", async () => {
    await connectClient()
    await startTab()
    bridge.call = () => Promise.reject(new Error("boom")) // anything that is not a ToolError
    expect((await call("list_folders")).error).toBe("FAILED: boom")
  })

  it("sends the tab's progress to a client that asked for it", async () => {
    await connectClient()
    await startTab()
    handler = (m, _p, send, id) => {
      if (m === "plan_sort") return plan(3)
      send({ type: "progress", id, progress: 0.5, message: "half" })
      send({ type: "progress", id, progress: 1 })
      send({ type: "result", id, ok: true, data: { sorted: 3 } })
      return undefined
    }
    const seen: { progress: number; message?: string }[] = []
    await client.callTool({ name: "sort_photos", arguments: { photos: ["a.jpg"], folder: "Good" } }, undefined, {
      onprogress: p => seen.push({ progress: p.progress, message: p.message })
    })
    await new Promise(r => setTimeout(r, 30))
    expect(seen.map(s => s.progress)).toEqual([0.5, 1])
    expect(seen[0].message).toBe("half")
  })

  it("answers the project resource with the error when the tab fails", async () => {
    await connectClient()
    await startTab()
    handler = (_m, _p, send, id) => {
      send({ type: "result", id, ok: false, error: { code: "BUSY", message: "A dialog is open" } })
      return undefined
    }
    const res = await client.readResource({ uri: "nata://project" })
    expect(JSON.parse((res.contents[0] as { text: string }).text)).toEqual({ error: "A dialog is open" })
  })

  it("serves the two prompts", async () => {
    await connectClient()
    for (const name of ["sort_by_rating", "separate_rejected_photos"]) {
      const prompt = await client.getPrompt({ name })
      expect(prompt.messages[0].content).toMatchObject({ type: "text" })
    }
  })
})
