# mcp-bridge

The tab's end of the AI agent (MCP) bridge (Settings > MCP): a WebSocket client to the local MCP server that runs the agent's calls (`get_status`, `list_folders`, `list_photos`, `set_marks`, `plan_sort`, `sort_photos`, `set_move_mode`, `create_folder`, `delete_folder`, `undo`) through the same actions as the UI and writes an audit log into the project folder.

## Public API (`index.ts`)
- `AgentBridge` - renders nothing; `fs` is the session (`FileSystemHook`) it acts on. While the Settings switch is off nothing is downloaded or opened (the `services/` code is imported lazily by `hooks/useAgentBridge.ts`).

No routes.

## Layout
`components/AgentBridge.tsx`, `hooks/useAgentBridge.ts` (follows the Settings switch in `@/shared/stores/mcp.store`, reports connect/disconnect), `services/bridge.service.ts` (connection, retry, call loop), `services/dispatch.service.ts` (the tools), `helpers/` (parameter checks, `McpFailure`, photo selection, audit shortening), `constants/`, `types/`, `locales/` (`toast.agentConnected`, `toast.agentDisconnected`).

## Dependencies
`@/core/project` (`appendAudit`), `@/core/{catalog,folders,session,ports}`, `@/shared/*` (including `@/shared/lib/mcp-bridge-protocol`, the protocol shared with the MCP server in `mcp/`). No other feature module.

## Tests
`bun test --timeout=30000 src/features/mcp-bridge`

## Removal
Safe to remove with its `<AgentBridge />` mount in the session layout (`src/app/routes/SessionLayout.tsx`); the MCP server (`mcp/`) and the Settings tab (`McpTab` in `settings`) are separate.
