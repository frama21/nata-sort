# mcp-bridge

The tab's end of the AI agent (MCP) bridge (Settings > MCP): a WebSocket client to the local MCP server that runs the agent's calls (status, list, marks, sort, folders, undo) through the same actions as the UI and writes an audit log into the project folder.

## Public API (`index.ts`)
- `AgentBridge` - renders nothing; `fs` is the sorter session it acts on. While the Settings switch is off nothing is downloaded or opened (the `services/` code is imported lazily by `hooks/useAgentBridge.ts`).

No routes.

## Layout
`services/bridge.service.ts` (connection, retry, call loop), `services/dispatch.service.ts` (the tools), `helpers/` (parameter checks, photo selection, audit shortening), `constants/`, `types/`.

## Dependencies
`@/core/project` (`appendAudit`), `@/core/{catalog,folders,session,ports}`, `@/shared/*`, `design-system/lib/mcp-bridge` (protocol). No other feature module.

## Tests
`bun test --timeout=30000 src/features/mcp-bridge`

## Removal
Safe to remove with its `<AgentBridge />` mount in the session layout (`src/app/routes/SessionLayout.tsx`); the MCP server and Settings tab are separate.
