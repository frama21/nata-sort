import type { FolderPort } from "@/core/ports"
// The audit log of what the AI agent did through the bridge: `.nata-sort-mcp-log.jsonl` in the project folder, one
// JSON line per call, the last 1,000 kept (design-system/foundations/Mcp.mdx, "Log audit").

const LOG_FILENAME = ".nata-sort-mcp-log.jsonl"
export const LOG_MAX_LINES = 1000
const MAX_STRING = 80
const MAX_LIST = 5

export interface AuditEntry {
  at: string
  tool: string
  /** Short: file contents never appear, long lists are cut. */
  params: unknown
  ok: boolean
  summary?: string
  error?: string
}

/**
 * Shortens tool parameters for the log: long strings are cut, long lists become a count.
 * @param value The parameters.
 * @returns A compact copy.
 */
export const compactParams = (value: unknown): unknown => {
  if (typeof value === "string") return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value
  if (Array.isArray(value))
    return value.length > MAX_LIST
      ? { count: value.length, first: value.slice(0, MAX_LIST).map(compactParams) }
      : value.map(compactParams)
  if (typeof value === "object" && value !== null)
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, compactParams(v)]))
  return value
}

/**
 * A one-line account of a result: its scalar fields only (no lists).
 * @param data What the call returned.
 * @returns The summary, at most 120 characters.
 */
export const summarize = (data: unknown): string => {
  if (typeof data !== "object" || data === null) return String(data ?? "").slice(0, 120)
  const scalars = Object.entries(data).filter(([, v]) => typeof v !== "object" || v === null)
  return JSON.stringify(Object.fromEntries(scalars)).slice(0, 120)
}

// One log write at a time: read-append-trim must not interleave.
let chain: Promise<unknown> = Promise.resolve()

/**
 * Appends a line to the log and trims it. Never throws: a log that cannot be written must not fail the call.
 * @param root The project folder.
 * @param entry What happened.
 * @returns Resolves when the line is written (or the attempt failed).
 */
export const appendAudit = (root: FolderPort, entry: AuditEntry): Promise<void> => {
  const run = async () => {
    try {
      const handle = await root.getFileHandle(LOG_FILENAME, { create: true })
      const old = await (await handle.getFile()).text()
      const lines = (old + JSON.stringify(entry) + "\n").split("\n").filter(Boolean)
      const writable = await handle.createWritable()
      await writable.write(lines.slice(-LOG_MAX_LINES).join("\n") + "\n")
      await writable.close()
    } catch (err) {
      console.warn("[MCP] could not write the audit log:", err)
    }
  }
  const result = chain.then(run, run)
  chain = result
  return result
}
