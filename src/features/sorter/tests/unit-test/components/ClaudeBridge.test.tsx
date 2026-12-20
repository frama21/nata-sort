import { act, render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"

import { stubGlobal } from "@/test/globals"
import { waitUntil } from "@/test/wait"
import { useMcpStore } from "@/shared/stores/mcp.store"
import { useStatusStore } from "@/shared/stores/status.store"
import { ClaudeBridge } from "../../../components/ClaudeBridge"
import type { FileSystemHook } from "@/shared/types/file-system.types"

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
}

const fsOf = (projectName: string | null, projectId: string | null) =>
  ({ projectName, projectId, getRootHandle: () => null }) as unknown as FileSystemHook

const messages = () => useStatusStore.getState().statuses.map(s => s.message)

describe("ClaudeBridge", () => {
  beforeEach(() => {
    FakeSocket.all = []
    stubGlobal("WebSocket", FakeSocket)
    useStatusStore.setState({ statuses: [] })
  })
  afterEach(() => {
    useMcpStore.setState({ enabled: false, port: 41174, status: "off" })
    useStatusStore.setState({ statuses: [] })
  })

  it("renders nothing and opens no connection while the switch is off", async () => {
    const { container } = render(<ClaudeBridge fs={fsOf("Trip", "p1")} />)
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(container).toBeEmptyDOMElement()
    expect(FakeSocket.all).toHaveLength(0)
  })

  it("connects on the chosen port, tells the server the project, and reports connect and disconnect", async () => {
    useMcpStore.setState({ enabled: true, port: 41200 })
    const view = render(<ClaudeBridge fs={fsOf("Trip", "p1")} />)
    await waitUntil(() => expect(FakeSocket.all).toHaveLength(1))
    const ws = FakeSocket.all[0]
    expect(ws.url).toBe("ws://127.0.0.1:41200")
    expect(useMcpStore.getState().status).toBe("waiting")

    act(() => ws.onopen?.())
    expect(ws.sent[0]).toMatchObject({ type: "hello", project: { id: "p1", name: "Trip" } })

    // The server's first call means an agent is connected.
    act(() => ws.onmessage?.({ data: JSON.stringify({ type: "call", id: "1", method: "ping", params: {} }) }))
    await waitUntil(() => expect(useMcpStore.getState().status).toBe("connected"))
    expect(messages()).toEqual(["AI agent connected"])

    // Another project opens: the server hears about it.
    view.rerender(<ClaudeBridge fs={fsOf("Wedding", "p2")} />)
    expect(ws.sent.at(-1)).toMatchObject({ type: "hello", project: { id: "p2", name: "Wedding" } })

    view.unmount()
    expect(ws.readyState).toBe(3)
    expect(useMcpStore.getState().status).toBe("off")
    expect(messages()).toEqual(["AI agent disconnected", "AI agent connected"]) // newest first
  })

  it("does not connect when it is switched off before the bridge code has loaded", async () => {
    useMcpStore.setState({ enabled: true })
    const view = render(<ClaudeBridge fs={fsOf(null, null)} />)
    view.unmount()
    await new Promise(resolve => setTimeout(resolve, 50))
    expect(FakeSocket.all).toHaveLength(0)
    expect(useMcpStore.getState().status).toBe("off")
  })

  it("restarts the connection when the port changes", async () => {
    useMcpStore.setState({ enabled: true, port: 41201 })
    render(<ClaudeBridge fs={fsOf(null, null)} />)
    await waitUntil(() => expect(FakeSocket.all).toHaveLength(1))
    act(() => useMcpStore.getState().setPort(41202))
    await waitUntil(() => expect(FakeSocket.all).toHaveLength(2))
    expect(FakeSocket.all[0].readyState).toBe(3)
    expect(FakeSocket.all[1].url).toBe("ws://127.0.0.1:41202")
  })
})
