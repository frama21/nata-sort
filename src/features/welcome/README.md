# welcome

The start screen of NATA at `/`: the "open a folder" frame (also a drop target), the recent projects list with rename/remove, and the "resume project" screen shown when a folder's permission lapsed after a refresh.

## Routes
- `/` (`WelcomePage`, nav label `nav.sorter`, order 0): `screen: "sorter"`, `session: true`. The app hands the session (one for all session routes) to the page as the `session` prop. When a project opens here the page moves to `/project/<id>` (a new history entry, with the `fromWelcome` hand-over state from `@/shared/lib/route-state`); a project still open when the page appears (Back from its URL) is closed.

## Public API (`index.ts`)
- `WelcomeView` - the start screen (`isLoading`, `onLoadDirectory`, `onOpenRecent`, `onDropFolder`); the `project` module shows it again while it lifts away over the workspace.
- `ResumeProject` - "allow access and resume" screen for a project URL.
- `RenameProjectDialog` - one-field rename dialog (also used by the project menu in `src/app`).

## Layout
`pages/WelcomePage.tsx` (calls `useWelcomePage`), `components/` (`WelcomeView`, `RecentProjects`, `RecentRow`, `RenameProjectDialog`, `ResumeProject`), `hooks/` (`useRecentProjects`, `useWelcomeDrop`, `useWelcomePage`), `helpers/` (`enterIndex`), `constants/` (`ROW_HEIGHT`, `VISIBLE_ROWS`), `types/`, `routes.ts`, `locales/`. Public: `WelcomeView`, `ResumeProject`, `RenameProjectDialog`.

## Dependencies
`@/core/recent` (recent list), `@/shared/*`. No other feature module.

## Tests
`bun test --parallel --timeout=30000 src/features/welcome`

## Removal
Safe to remove once the `project` module and `src/app/layouts/ProjectMenu.tsx` stop importing it; the app then has no `/` route. Its i18n keys (`welcome.*`, `nav.sorter`, `sorter.resume*`, `toast.recent*`) live in `locales/`.
