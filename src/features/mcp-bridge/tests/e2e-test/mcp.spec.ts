import { existsSync } from "node:fs"
import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js"
import { ElicitRequestSchema } from "@modelcontextprotocol/sdk/types.js"
import { expect, test, type Page } from "@playwright/test"

// An AI agent controlling NATA (design-system/foundations/Mcp.mdx): the real MCP server (`node mcp/server.ts`) is
// started as a child process, and an SDK client drives its tools against the tab through the WebSocket bridge.
// Runs in the system Google Chrome, like the other specs that reopen OPFS handles (see recent-projects.spec.ts).
const CHROME = process.env.CHROME_PATH ?? "/opt/google/chrome/chrome"
test.skip(!existsSync(CHROME), `needs Google Chrome at ${CHROME} (set CHROME_PATH)`)
test.use({ launchOptions: { executablePath: CHROME } })
test.describe.configure({ mode: "serial" })

const FOLDER = "e2e-mcp"
// Not the default 41174 (a real MCP server of the user is never touched); one port per Playwright worker.
const PORT = 41184 + Number(process.env.TEST_PARALLEL_INDEX ?? 0)

/** The project: OPFS folder `FOLDER` with `count` small PNGs, opened through the stand-in for the folder picker. */
const openProject = async (page: Page, count = 3) => {
  await page.addInitScript(folder => {
    window.showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle(folder, { create: true })
  }, FOLDER)
  await page.goto("/")
  await page.evaluate(
    async ([folder, count]) => {
      const root = await navigator.storage.getDirectory()
      await root.removeEntry(folder, { recursive: true }).catch(() => {})
      const dir = await root.getDirectoryHandle(folder, { create: true })
      for (let i = 1; i <= count; i++) {
        const canvas = new OffscreenCanvas(64 + i, 48)
        canvas.getContext("2d")!.fillRect(0, 0, 64 + i, 48)
        const file = await dir.getFileHandle(`photo_${String(i).padStart(2, "0")}.png`, { create: true })
        const writable = await file.createWritable()
        await writable.write(await canvas.convertToBlob({ type: "image/png" }))
        await writable.close()
      }
    },
    [FOLDER, count] as const
  )
  await page.getByRole("button", { name: "Open folder" }).click()
  await expect(page.getByRole("img", { name: "photo_01.png" })).toBeVisible()
}

/** Settings > MCP: set the port, turn the switch on, close the dialog. */
const turnOn = async (page: Page) => {
  await page.getByRole("button", { name: "Settings" }).click()
  await page.getByRole("tab", { name: "MCP" }).click()
  const port = page.getByRole("spinbutton", { name: "Port" })
  await port.fill(String(PORT))
  await port.press("Enter")
  await expect(page.getByTestId("mcp-status")).toHaveText("Off")
  await page.getByRole("switch", { name: "Allow AI agents to control NATA" }).click()
  await expect(page.getByTestId("mcp-status")).toHaveText("Connected")
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toBeHidden()
}

/** Files of a directory inside the project ("" is the project folder). */
const filesIn = (page: Page, sub = "") =>
  page.evaluate(
    async ([folder, sub]) => {
      let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
      try {
        if (sub) dir = await dir.getDirectoryHandle(sub)
      } catch {
        return null
      }
      const out: string[] = []
      for await (const e of dir.values()) if (e.kind === "file" && e.name.endsWith(".png")) out.push(e.name)
      return out.sort()
    },
    [FOLDER, sub] as const
  )

const readText = (page: Page, name: string) =>
  page.evaluate(
    async ([folder, name]) => {
      const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
      try {
        return await (await (await dir.getFileHandle(name)).getFile()).text()
      } catch {
        return null
      }
    },
    [FOLDER, name] as const
  )

let client: Client | null = null
let answer: "accept" | "decline" = "accept"
let asked: string[] = []

/** Starts the MCP server as a child process and connects an SDK client that answers confirmations. */
const connectClient = async (baseURL: string, elicitation = true) => {
  asked = []
  client = new Client({ name: "e2e", version: "1" }, { capabilities: elicitation ? { elicitation: {} } : {} })
  if (elicitation)
    client.setRequestHandler(ElicitRequestSchema, req => {
      asked.push(req.params.message)
      return { action: answer, ...(answer === "accept" ? { content: { confirm: true } } : {}) }
    })
  await client.connect(
    new StdioClientTransport({
      command: "node",
      args: ["mcp/server.ts"],
      cwd: process.cwd(),
      env: {
        ...(process.env as Record<string, string>),
        NATA_MCP_PORT: String(PORT),
        NATA_MCP_ORIGINS: new URL(baseURL).origin
      },
      stderr: "ignore"
    })
  )
}

const tool = async (name: string, args: Record<string, unknown> = {}) => {
  const r = (await client!.callTool({ name, arguments: args })) as {
    isError?: boolean
    content: { text: string }[]
  }
  const text = r.content[0].text
  return r.isError
    ? { error: text }
    : { data: JSON.parse(text) as Record<string, unknown> & { photos?: { name: string }[] } }
}

test.afterEach(async () => {
  await client?.close().catch(() => undefined) // closes only the server we started
  client = null
  answer = "accept"
})

test("connects, shows the status and toasts, and answers get_status", async ({ page, baseURL }) => {
  await openProject(page)
  await connectClient(baseURL!)
  await turnOn(page)
  await expect(page.getByText("AI agent connected")).toBeVisible()
  const status = await tool("get_status")
  expect(status.data).toMatchObject({
    source: "tab",
    project: "e2e-mcp",
    photos: 3,
    unsorted: 3,
    move_mode: "copy"
  })
  expect((status.data as { bridge: unknown }).bridge).toMatchObject({ connected: true, project: "e2e-mcp" })
})

test("An AI agent sorts like the UI: folder, marks, copy, undo, and an audit log", async ({ page, baseURL }) => {
  await openProject(page)
  await connectClient(baseURL!)
  await turnOn(page)

  expect(await tool("create_folder", { name: "Picks" })).toEqual({ data: { created: "Picks" } })
  await expect(page.getByRole("button", { name: "Sort to Picks" }).first()).toBeVisible()
  expect((await tool("create_folder", { name: "picks" })).error).toMatch(/^INVALID/)

  expect(
    (await tool("set_marks", { photos: ["photo_01.png", "photo_02.png"], rating: 5, flag: "pick" })).data
  ).toMatchObject({ updated: 2 })
  await expect
    .poll(async () => JSON.parse((await readText(page, ".creative-suite.json")) ?? "{}").writer?.app)
    .toBe("nata-sort")
  expect((await tool("list_photos", { min_rating: 4, flag: "pick" })).data).toMatchObject({
    total: 2,
    photos: [{ name: "photo_01.png", rating: 5, flag: "pick" }, { name: "photo_02.png" }]
  })

  // A preview first, then Copy of 2 photos: no confirmation (Copy, at most 20 photos).
  expect((await tool("plan_sort", { where: { min_rating: 4 }, folder: "Picks" })).data).toMatchObject({
    will_sort: 2,
    needs_confirmation: false,
    mode: "copy"
  })
  expect(await filesIn(page, "Picks")).toEqual([])
  expect((await tool("sort_photos", { where: { min_rating: 4 }, folder: "Picks" })).data).toEqual({
    sorted: 2,
    failed: 0,
    folder: "Picks",
    mode: "copy"
  })
  expect(asked).toEqual([])
  expect(await filesIn(page, "Picks")).toEqual(["photo_01.png", "photo_02.png"])
  expect(await filesIn(page)).toEqual(["photo_01.png", "photo_02.png", "photo_03.png"])
  expect((await tool("list_folders")).data).toMatchObject({ folders: [{ name: "Picks", photos: 2 }] })
  expect((await tool("list_photos", { unsorted: true })).data).toMatchObject({
    total: 1,
    photos: [{ name: "photo_03.png" }]
  })

  // The UI's own undo applies to it.
  expect((await tool("undo")).data).toEqual({ undone: true })
  await expect.poll(() => filesIn(page, "Picks")).toEqual([])
  expect((await tool("undo")).error).toMatch(/^NOT_FOUND/)

  const log = ((await readText(page, ".nata-sort-mcp-log.jsonl")) ?? "")
    .trim()
    .split("\n")
    .map(l => JSON.parse(l))
  expect(log.map(l => l.tool)).toEqual([
    "create_folder",
    "create_folder",
    "set_marks",
    "list_photos",
    "plan_sort",
    "plan_sort", // sort_photos plans first, to know what to ask
    "sort_photos",
    "list_folders",
    "list_photos",
    "undo",
    "undo"
  ])
  expect(log.map(l => l.ok)).toEqual([true, false, true, true, true, true, true, true, true, true, false])
  expect(log[6]).toMatchObject({
    params: { folder: "Picks", mode: "copy", photos: ["photo_01.png", "photo_02.png"] }, // the confirmed names
    summary: expect.stringContaining('"sorted":2')
  })
  expect(JSON.stringify(log)).not.toContain("base64")
})

test("Cut asks the user: declined changes nothing, accepted moves the photo", async ({ page, baseURL }) => {
  await openProject(page)
  await connectClient(baseURL!)
  await turnOn(page)
  await tool("create_folder", { name: "Keep" })

  answer = "decline"
  expect((await tool("sort_photos", { photos: ["photo_01.png"], folder: "Keep", mode: "cut" })).error).toMatch(
    /^DENIED/
  )
  expect(asked).toEqual(["Move 1 photo to Keep?"])
  expect(await filesIn(page)).toEqual(["photo_01.png", "photo_02.png", "photo_03.png"])
  expect(await filesIn(page, "Keep")).toEqual([])
  expect((await tool("set_move_mode", { mode: "cut" })).error).toMatch(/^DENIED/)
  await expect(page.getByRole("radio", { name: "Copy" })).toBeChecked()

  answer = "accept"
  expect(
    (await tool("sort_photos", { photos: ["photo_01.png"], folder: "Keep", mode: "cut" })).data
  ).toMatchObject({ sorted: 1, mode: "cut" })
  expect(await filesIn(page)).toEqual(["photo_02.png", "photo_03.png"])
  expect(await filesIn(page, "Keep")).toEqual(["photo_01.png"])
  await expect
    .poll(
      async () =>
        JSON.parse((await readText(page, ".creative-suite.json")) ?? "{}").files &&
        Object.values(
          JSON.parse((await readText(page, ".creative-suite.json"))!).files as Record<string, { path: string }>
        ).map(f => f.path)
    )
    .toEqual(["Keep/photo_01.png"])

  expect((await tool("undo")).data).toEqual({ undone: true })
  await expect.poll(() => filesIn(page)).toEqual(["photo_01.png", "photo_02.png", "photo_03.png"])

  // A client that cannot ask is refused, whatever the arguments say.
  await client!.close()
  await connectClient(baseURL!, false)
  await expect(page.getByTestId("mcp-status")).toBeHidden()
  await expect.poll(async () => (await tool("get_status")).data?.bridge).toMatchObject({ connected: true })
  expect(
    (await tool("sort_photos", { photos: ["photo_01.png"], folder: "Keep", mode: "cut", confirm: true })).error
  ).toMatch(/^DENIED/)
  expect(await filesIn(page, "Keep")).toEqual([])
})

test("sorting more than 20 photos asks, even in Copy mode", async ({ page, baseURL }) => {
  await openProject(page, 22)
  await connectClient(baseURL!)
  await turnOn(page)
  await tool("create_folder", { name: "All" })

  answer = "decline"
  expect((await tool("sort_photos", { where: { unsorted: true }, folder: "All" })).error).toMatch(/^DENIED/)
  expect(asked).toEqual(["Copy 22 photos to All?"])
  expect(await filesIn(page, "All")).toEqual([])

  answer = "accept"
  expect((await tool("sort_photos", { where: { unsorted: true }, folder: "All" })).data).toMatchObject({
    sorted: 22,
    failed: 0
  })
  expect(await filesIn(page, "All")).toHaveLength(22)
})

test("deleting a folder needs confirmation", async ({ page, baseURL }) => {
  await openProject(page)
  await connectClient(baseURL!)
  await turnOn(page)
  await tool("create_folder", { name: "Temp" })
  await tool("sort_photos", { photos: ["photo_01.png"], folder: "Temp" })
  expect(await filesIn(page, "Temp")).toEqual(["photo_01.png"])

  answer = "decline"
  expect((await tool("delete_folder", { name: "Temp" })).error).toMatch(/^DENIED/)
  expect(asked[0]).toMatch(/^Delete the folder Temp\? It holds 1 photo sorted by NATA/)
  await expect(page.getByRole("button", { name: "Sort to Temp" }).first()).toBeVisible()
  expect(await filesIn(page, "Temp")).toEqual(["photo_01.png"])

  answer = "accept"
  expect((await tool("delete_folder", { name: "Temp" })).data).toEqual({ deleted: "Temp" })
  await expect(page.getByRole("button", { name: "Sort to Temp" })).toHaveCount(0)
  expect(await filesIn(page, "Temp")).toBeNull()
  expect(await filesIn(page)).toHaveLength(3)
})

test("an open dialog makes NATA BUSY; turning the switch off disconnects", async ({ page, baseURL }) => {
  await openProject(page)
  await connectClient(baseURL!)
  await turnOn(page)

  await page.getByRole("button", { name: "Settings" }).click()
  expect((await tool("create_folder", { name: "Nope" })).error).toMatch(/^BUSY/)
  expect((await tool("list_photos")).data).toMatchObject({ total: 3 }) // reading is fine
  await page.getByRole("tab", { name: "MCP" }).click()
  await page.getByRole("switch", { name: "Allow AI agents to control NATA" }).click()
  await expect(page.getByTestId("mcp-status")).toHaveText("Off")
  await expect(page.getByText("AI agent disconnected")).toBeVisible()
  await expect.poll(async () => (await tool("get_status")).data?.bridge).toEqual({ connected: false })
  expect((await tool("undo")).error).toMatch(/^NO_TAB/)
})

test("the switch is off by default and the app opens no connection", async ({ page }) => {
  const sockets: string[] = []
  page.on("websocket", ws => sockets.push(ws.url()))
  await openProject(page)
  await page.getByRole("button", { name: "Settings" }).click()
  await page.getByRole("tab", { name: "MCP" }).click()
  await expect(page.getByRole("switch", { name: "Allow AI agents to control NATA" })).not.toBeChecked()
  await expect(page.getByTestId("mcp-status")).toHaveText("Off")
  expect(sockets.filter(u => u.includes("127.0.0.1"))).toEqual([])
})

test("the MCP tab fits the dialog: only the config block scrolls sideways", async ({ page }) => {
  await openProject(page)
  await page.getByRole("button", { name: "Settings" }).click()
  await page.getByRole("tab", { name: "MCP" }).click()
  const panel = page.getByRole("tabpanel")
  await expect(panel.getByRole("heading", { name: "Connect an AI agent" })).toBeVisible()
  const { content, dialogRight, panelRight } = await panel.evaluate(el => ({
    content: [el.scrollWidth, el.clientWidth],
    panelRight: el.getBoundingClientRect().right,
    dialogRight: (el.closest("[role=dialog]") as HTMLElement).getBoundingClientRect().right
  }))
  expect(content[0]).toBeLessThanOrEqual(content[1])
  expect(panelRight).toBeLessThanOrEqual(dialogRight)
})

// ---- the project database changed outside NATA (with or without MCP) ----------------------------------------

/** Rewrites `.nata-sort-db.json` the way another program would. */
const editDb = (page: Page, change: Record<string, unknown>) =>
  page.evaluate(
    async ([folder, change]) => {
      const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
      const handle = await dir.getFileHandle(".nata-sort-db.json")
      const state = JSON.parse(await (await handle.getFile()).text())
      const writable = await handle.createWritable()
      await writable.write(JSON.stringify({ ...state, ...change }))
      await writable.close()
    },
    [FOLDER, change] as const
  )

const windowBack = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")))

test("a database changed outside NATA is reloaded in place with an info toast", async ({ page }) => {
  await openProject(page)
  await page.getByRole("textbox", { name: "Add folder" }).fill("Keep")
  await page.getByRole("textbox", { name: "Add folder" }).press("Enter")
  await expect(page.getByRole("button", { name: "Sort to Keep" }).first()).toBeVisible()
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()) // arrows must not move a radio group
  await page.keyboard.press("ArrowRight") // on photo_02
  await expect(page.getByRole("img", { name: "photo_02.png" })).toBeVisible()
  await expect(page.getByRole("radio", { name: "Copy" })).toBeChecked()

  await editDb(page, { moveMode: "cut" })
  await windowBack(page)
  await expect(page.getByText("Project updated outside NATA")).toBeVisible()
  await expect(page.getByRole("radio", { name: "Cut" })).toBeChecked()
  await expect(page.getByRole("img", { name: "photo_02.png" })).toBeVisible() // the photo in view stays
  await expect(page.getByText("Project changed outside NATA")).toHaveCount(0)

  // Nothing more changed: coming back again does nothing.
  await windowBack(page)
  // Two frames let the handler run before the check.
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
  await expect(page.getByRole("radio", { name: "Cut" })).toBeChecked()
})

test("with a save in flight the banner asks: Keep mine, or Reload", async ({ page }) => {
  await openProject(page)
  // Writes to the database file are slow while `window.slow` is set, so the app is "saving" for a while.
  await page.evaluate(() => {
    const proto = FileSystemFileHandle.prototype
    const original = proto.createWritable
    proto.createWritable = async function (this: FileSystemFileHandle, ...args) {
      const w = window as unknown as { slow?: boolean; slowSaves?: number }
      if (w.slow && this.name === ".nata-sort-db.json") {
        w.slowSaves = (w.slowSaves ?? 0) + 1
        await new Promise(r => setTimeout(r, 1500))
        w.slowSaves--
      }
      return original.apply(this, args)
    }
  })
  const slowSave = async () => {
    await page.evaluate(() => ((window as unknown as { slow: boolean }).slow = true))
    await page.getByRole("radio", { name: "Cut" }).click() // a user action: written to the database
    await page.evaluate(() => ((window as unknown as { slow: boolean }).slow = false))
  }

  await slowSave()
  await editDb(page, { currentIndex: 2 })
  await windowBack(page)
  const banner = page.getByRole("status").filter({ hasText: "Project changed outside NATA" })
  await expect(banner).toBeVisible()
  await expect(banner).toContainText("You have unsaved changes here.")
  await banner.getByRole("button", { name: "Keep mine" }).click()
  await expect(banner).toBeHidden()
  await expect(page.getByText("Project updated outside NATA")).toHaveCount(0)

  // The slow save ends.
  await page.waitForFunction(() => !(window as unknown as { slowSaves?: number }).slowSaves)
  await page.getByRole("radio", { name: "Copy" }).click()
  await expect
    .poll(async () => JSON.parse((await readText(page, ".nata-sort-db.json")) ?? "{}").moveMode)
    .toBe("copy")
  await slowSave()
  await editDb(page, { moveMode: "copy" })
  await windowBack(page)
  await expect(banner).toBeVisible()
  await banner.getByRole("button", { name: "Reload" }).click()
  await expect(banner).toBeHidden()
  await expect(page.getByText("Project updated outside NATA")).toBeVisible()
})
