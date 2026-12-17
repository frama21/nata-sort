// The audit log of what an AI agent did through the MCP bridge: `.nata-sort-mcp-log.jsonl` in the project folder,
// one JSON line per call, the last 1,000 kept (design-system/foundations/Mcp.mdx, "Log audit"). One writer for the
// tab (browser handle) and for the MCP server without a tab (Node folder).
import type { FolderPort } from "../ports/folder.types"

export const AUDIT_LOG_FILENAME = ".nata-sort-mcp-log.jsonl"
export const AUDIT_LOG_MAX_LINES = 1000

export interface AuditEntry {
  at: string
  tool: string
  /** Short: file contents never appear, long lists are cut. */
  params: unknown
  ok: boolean
  summary?: string
  error?: string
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
      const handle = await root.getFileHandle(AUDIT_LOG_FILENAME, { create: true })
      const old = await (await handle.getFile()).text()
      const lines = (old + JSON.stringify(entry) + "\n").split("\n").filter(Boolean)
      const writable = await handle.createWritable()
      await writable.write(lines.slice(-AUDIT_LOG_MAX_LINES).join("\n") + "\n")
      await writable.close()
    } catch (err) {
      console.warn("[MCP] could not write the audit log:", err)
    }
  }
  const result = chain.then(run, run)
  chain = result
  return result
}
