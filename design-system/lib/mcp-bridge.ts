// Kontrak bridge MCP: pesan antara server MCP lokal (Node, `<repo>/mcp/server.ts`) dan tab app yang terbuka.
// Satu sumber, disalin ke tiga repo. Tiap app mengimplementasikan sisi tab dan sisi server sendiri, dan lulus fixture
// yang sama (lib/mcp-bridge-fixtures). Aturan lengkap: foundations/Mcp.mdx.

export type McpApp = "nata-sort" | "rona-photo" | "kala-video"

/** Port WebSocket bawaan per app (127.0.0.1). Bisa diganti env `<APP>_MCP_PORT` di server dan input port di Settings. */
export const MCP_BRIDGE_PORTS: Record<McpApp, number> = { "rona-photo": 41173, "nata-sort": 41174, "kala-video": 41175 }

/** Origin tab yang boleh tersambung, per app. Server menolak Origin lain (env `<APP>_MCP_ORIGINS` menambah, dipisah koma). */
export const MCP_BRIDGE_ORIGINS: Record<McpApp, readonly string[]> = {
  "rona-photo": ["https://rona.frama.my.id", "http://localhost:5173", "http://127.0.0.1:5173"],
  "nata-sort": ["https://nata.frama.my.id", "http://localhost:5174", "http://127.0.0.1:5174"],
  "kala-video": ["https://kala.frama.my.id", "http://localhost:5175", "http://127.0.0.1:5175"]
}

/** Versi protokol bridge. Naik hanya bila pesan berubah tidak kompatibel; server menolak `hello` dengan versi lain. */
export const MCP_BRIDGE_PROTOCOL = 1

/** Batas waktu satu `call` (ms). Aksi panjang (ekspor) mengirim `progress` agar tidak dianggap macet. */
export const MCP_CALL_TIMEOUT_MS = 120_000

export const MCP_ERROR_CODES = ["NO_TAB", "NO_PROJECT", "NOT_FOUND", "INVALID", "BUSY", "DENIED", "FAILED"] as const
export type McpErrorCode = (typeof MCP_ERROR_CODES)[number]

export interface McpProjectRef {
  /** Id project milik app (RONA `db.id`, NATA id recent project, KALA id project). */
  id: string
  /** Nama folder project. */
  name: string
}

/** Tab → server, pesan pertama setelah tersambung, dan lagi setiap project dibuka atau ditutup. */
export interface McpHello {
  type: "hello"
  protocol: number
  app: McpApp
  version: string
  project: McpProjectRef | null
}

/** Server → tab: jalankan satu aksi. `method` = nama tool tanpa awalan app (mis. `sort_photos`). */
export interface McpCall {
  type: "call"
  id: string
  method: string
  params: Record<string, unknown>
}

/** Tab → server: hasil satu call. */
export type McpResult =
  | { type: "result"; id: string; ok: true; data: unknown }
  | { type: "result"; id: string; ok: false; error: { code: McpErrorCode; message: string } }

/** Tab → server: kemajuan call panjang (0..1). Mengatur ulang batas waktu call itu. */
export interface McpProgress {
  type: "progress"
  id: string
  progress: number
  message?: string
}

export type McpTabMessage = McpHello | McpResult | McpProgress
export type McpServerMessage = McpCall

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === "string"
const APPS: readonly string[] = ["nata-sort", "rona-photo", "kala-video"]

/**
 * Memeriksa pesan dari tab. Pesan dari luar proses dianggap tidak tepercaya: bentuk salah = null, tidak pernah melempar.
 * @param v - Hasil `JSON.parse` pesan WebSocket.
 * @returns Pesan yang valid, atau null.
 */
export function parseTabMessage(v: unknown): McpTabMessage | null {
  if (!isObj(v)) return null
  if (v.type === "hello") {
    const p = v.project
    const projectOk = p === null || (isObj(p) && isStr(p.id) && isStr(p.name))
    return typeof v.protocol === "number" && APPS.includes(v.app as string) && isStr(v.version) && projectOk
      ? (v as unknown as McpHello)
      : null
  }
  if (v.type === "result") {
    if (!isStr(v.id) || typeof v.ok !== "boolean") return null
    if (v.ok) return "data" in v ? (v as unknown as McpResult) : null
    const e = v.error
    return isObj(e) && MCP_ERROR_CODES.includes(e.code as McpErrorCode) && isStr(e.message) ? (v as unknown as McpResult) : null
  }
  if (v.type === "progress")
    return isStr(v.id) && typeof v.progress === "number" && v.progress >= 0 && v.progress <= 1 && (v.message === undefined || isStr(v.message))
      ? (v as unknown as McpProgress)
      : null
  return null
}

/**
 * Memeriksa pesan dari server (sisi tab).
 * @param v - Hasil `JSON.parse` pesan WebSocket.
 * @returns Call yang valid, atau null.
 */
export function parseServerMessage(v: unknown): McpServerMessage | null {
  return isObj(v) && v.type === "call" && isStr(v.id) && isStr(v.method) && /^[a-z][a-z0-9_]*$/.test(v.method) && isObj(v.params)
    ? (v as unknown as McpCall)
    : null
}
