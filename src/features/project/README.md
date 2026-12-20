# project

The sorting screen of NATA. One page (`ProjectPage`) serves both routes, `/` and `/project/:projectId?`, because they share one session and the welcome -> workspace cross-fade.

## Routes
- `/` (nav label `nav.sorter`, order 0) and `/project/:projectId?`: `screen: "sorter"`, `session: true`. The app hands the open project to the page as the `session` prop.

## What it does
- Shows the start screen (`@/features/welcome`) while nothing is open and the workspace (`@/features/editor`) once a project is open; the start screen lifts away over the workspace.
- Keeps the URL and the session in step (`/project/<id>` while open, resume or back to `/` on refresh), registers the project menu in `shared/stores/project.store`, warns on tab close mid-write, and asks before leaving the page.

## Public API
None (`index.ts` is empty); reached only through `routes.ts`.

## Dependencies
`@/features/welcome`, `@/features/editor`, `@/features/mcp-bridge`, `@/core/project`, `@/core/recent`, `@/shared/*`.

## Tests
`bun test --timeout=30000 src/features/project`

## Removal
Safe to remove with its `routes.ts`; the app then has no `/` route.
