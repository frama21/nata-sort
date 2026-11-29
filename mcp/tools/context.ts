import { basename } from "node:path"

import type { Bridge } from "../bridge.ts"
import type { Elicitor } from "../confirm.ts"
import { appendAudit, type DiskProject } from "../disk.ts"
import { NO_TAB_MESSAGE, ToolError } from "../errors.ts"

export interface Ctx {
  bridge: Bridge
  elicitor: Elicitor
  /** The project last read from disk, for the `nata://project` resource. */
  lastDisk: { project: DiskProject | null }
}

/** What a handler may do besides answering: report progress of a long call. */
export interface CallExtra {
  progress?: (progress: number, message?: string) => void
}

export const DEFAULT_LIMIT = 200
export const MAX_LIMIT = 1000

/**
 * Whether a call goes to the connected tab: a tab with a project is connected, and `project_path` (if given)
 * names that same project folder. Otherwise it is served from disk.
 * @param ctx The server context.
 * @param projectPath The `project_path` argument.
 * @returns True for the tab.
 */
export const usesTab = (ctx: Ctx, projectPath?: string): boolean => {
  const project = ctx.bridge.tab?.project
  return !!project && (!projectPath || basename(projectPath) === project.name)
}

/**
 * One page of a list.
 * @param items The whole list.
 * @param limit Page size.
 * @param offset Where the page starts.
 * @returns The page.
 */
export const paged = <T>(items: T[], limit = DEFAULT_LIMIT, offset = 0): T[] => items.slice(offset, offset + limit)

/**
 * Notes a write made without a tab in the project's audit log. A log that cannot be written never fails the tool.
 * @param projectPath The project folder.
 * @param tool The tool name.
 * @param params What was asked (compact).
 * @param summary What happened.
 */
export const auditDisk = async (projectPath: string, tool: string, params: unknown, summary: string) => {
  try {
    await appendAudit(projectPath, { tool, params, ok: true, summary })
  } catch (err) {
    console.error("[nata-mcp] could not write the audit log:", err instanceof Error ? err.message : err)
  }
}

/**
 * Fails with the right code when there is nothing to act on: no tab (or no project in it) and no `project_path`.
 * @param ctx The server context.
 */
export function noSource(ctx: Ctx): never {
  if (ctx.bridge.tab) throw new ToolError("NO_PROJECT", "NATA is connected but no project is open there")
  throw new ToolError("NO_TAB", NO_TAB_MESSAGE)
}
