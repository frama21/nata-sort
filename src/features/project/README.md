# project

The workspace of NATA at a project's own URL, `/project/:projectId?`. Its start screen sibling, `/`, is the `welcome` module; both routes are one `screen: "sorter"`, so the start screen swaps for the workspace in place and the session (the app's, shared by every `session: true` route) carries the open project across.

## Routes
- `/project/:projectId?` (`ProjectPage`): `screen: "sorter"`, `session: true`. The app hands the open project to the page as the `session` prop. A bare `/project` goes to `/`.

## What it does
- Shows the workspace (`@/features/editor`) once a project is open. When the start screen opened it (`fromWelcome` state), the start screen lifts away over the workspace first. On a refresh or bookmark with nothing open it shows the splash or the resume prompt (`@/features/welcome`) and reopens the project.
- Keeps the URL and the session in step, registers the project menu in `shared/stores/project.store`, plays the close exit, warns on tab close mid-write, and asks before leaving the page.
- The session's error banner and the AI agent bridge are not here: they belong to the session layout in `src/app/routes`.

## Layout
`pages/ProjectPage.tsx` (calls `useProjectPage`, which composes `useBareProjectRedirect`, `useUrlSync`, `useProjectResume`, `useWelcomeTransition`, `useWorkspaceClose`, `useProjectMenu`, `useLeaveBlocker`, `useUnloadWarning`, `useOwnNavigation`); `components/` `StartScreen` (resume prompt, splash or `WelcomeView`) and `LeaveDialog`; `constants/` (`WELCOME_EXIT_MS`, `WORKSPACE_EXIT_MS`); `locales/` (`sorter.leave*`).

## Public API
None (`index.ts` is comment-only); reached only through `routes.ts`.

## Dependencies
`@/features/welcome`, `@/features/editor`, `@/core/project`, `@/core/recent`, `@/shared/*`.

## Tests
`bun test --parallel --timeout=30000 src/features/project`

## Removal
Safe to remove with its `routes.ts`; the app then has no workspace route.
