import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { z } from "zod"

import { ToolError } from "../errors.ts"
import type { CallExtra, Ctx } from "./context.ts"
import {
  getStatus,
  getStatusSchema,
  listFolders,
  listFoldersSchema,
  listPhotos,
  listPhotosSchema,
  setMarks,
  setMarksSchema
} from "./read.ts"
import {
  createFolder,
  createFolderSchema,
  deleteFolder,
  deleteFolderSchema,
  planSort,
  setMoveMode,
  setMoveModeSchema,
  sortPhotos,
  sortSchema,
  undo
} from "./sort.ts"

const text = (value: unknown, isError = false) => ({
  content: [{ type: "text" as const, text: typeof value === "string" ? value : JSON.stringify(value) }],
  ...(isError ? { isError: true } : {})
})

/**
 * Turns a thrown error into a tool error result, `CODE: message`. Nothing else leaks (no stack, no paths).
 * @param err What was thrown.
 * @returns The MCP tool result.
 */
const failure = (err: unknown) => {
  if (err instanceof ToolError) return text(`${err.code}: ${err.message}`, true)
  const message = err instanceof Error ? err.message : "unknown error"
  return text(`FAILED: ${message}`, true)
}

/**
 * Registers the NATA tools, the project resource and the prompts.
 * @param server The MCP server.
 * @param ctx The server context.
 */
export const registerTools = (server: McpServer, ctx: Ctx) => {
  const tool = <A>(
    name: string,
    description: string,
    schema: z.ZodRawShape,
    run: (ctx: Ctx, args: A, extra: CallExtra) => Promise<unknown>
  ) =>
    server.registerTool(name, { description, inputSchema: schema }, async (args, e) => {
      const token = e._meta?.progressToken
      const progress: CallExtra["progress"] =
        token === undefined
          ? undefined
          : (p, message) =>
              void e
                .sendNotification({
                  method: "notifications/progress",
                  params: { progressToken: token, progress: p, total: 1, ...(message ? { message } : {}) }
                })
                .catch(() => undefined)
      try {
        const data = await run(ctx, args as A, { progress })
        console.error(`[nata-mcp] ${name} ok`)
        return text(data)
      } catch (err) {
        console.error(`[nata-mcp] ${name} failed: ${err instanceof Error ? err.message : err}`)
        return failure(err)
      }
    })

  tool(
    "get_status",
    "Whether NATA is connected, the open project, and its counts (photos, sorted, folders, move mode).",
    getStatusSchema,
    getStatus
  )
  tool(
    "list_folders",
    "List the sort folders of the project with how many photos each holds.",
    listFoldersSchema,
    listFolders
  )
  tool(
    "list_photos",
    "List photos with their sort folder, rating, label and flag. Filters combine; the label filter takes a preset or custom (any hex colour). A label is a preset name or a #rrggbb hex. Compact: unset fields are left out.",
    listPhotosSchema,
    listPhotos
  )
  tool(
    "set_marks",
    "Set rating (0-5), colour label (a preset, or a lowercase #rrggbb hex; none clears) and/or flag of photos in the shared catalog. Works without NATA open when project_path is given. Undo does not cover marks.",
    setMarksSchema,
    setMarks
  )
  tool(
    "plan_sort",
    "Preview sorting photos into a folder without changing anything: how many would be sorted, in which mode, and whether the user must confirm.",
    sortSchema,
    planSort
  )
  tool(
    "sort_photos",
    "Copy or move photos into a sort folder in the open NATA tab (names, or a filter on marks). Cut mode and more than 20 photos ask the user to confirm. Undoable with undo.",
    sortSchema,
    sortPhotos
  )
  tool(
    "set_move_mode",
    "Set NATA's sorting mode to copy (default) or cut. Cut asks the user to confirm.",
    setMoveModeSchema,
    setMoveMode
  )
  tool("create_folder", "Create a sort folder in the open project.", createFolderSchema, createFolder)
  tool(
    "delete_folder",
    "Delete a sort folder (only the files NATA put there; the user must confirm).",
    deleteFolderSchema,
    deleteFolder
  )
  tool("undo", "Undo the last sort in NATA (the same undo as the app's).", {}, undo)

  server.registerResource(
    "project",
    "nata://project",
    { description: "The open NATA project, or the project last read from disk", mimeType: "application/json" },
    async uri => {
      let body: unknown = { project: null, hint: "No project open" }
      try {
        if (ctx.bridge.tab?.project) body = await getStatus(ctx, {})
        else if (ctx.lastDisk.project) {
          const { photos, ...rest } = ctx.lastDisk.project
          body = { source: "disk", ...rest, photos: photos.length }
        }
      } catch (err) {
        body = { error: err instanceof Error ? err.message : "unknown error" }
      }
      return { contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(body) }] }
    }
  )

  const prompt = (name: string, title: string, description: string, body: string) =>
    server.registerPrompt(name, { title, description }, () => ({
      messages: [{ role: "user" as const, content: { type: "text" as const, text: body } }]
    }))
  prompt(
    "sort_by_rating",
    "Sort by rating",
    "Sort the rated photos into one folder per rating.",
    'In NATA, call get_status, then list_photos with min_rating 1 and unsorted true. For each rating from 5 down to 1 make a folder named "N stars" with create_folder if it does not exist, plan_sort the photos with that exact rating into it, and then sort_photos. Report how many photos went where. Do not use Cut mode unless I ask.'
  )
  prompt(
    "separate_rejected_photos",
    "Separate rejected photos",
    "Move the photos flagged as rejected into a Rejected folder.",
    'In NATA, create a folder named "Rejected" if it does not exist, then plan_sort the photos with flag reject into it and show me the plan. Sort them in Copy mode unless I say Cut, and tell me how many went there.'
  )
}
