# welcome

The start screen of NATA: the "open a folder" frame (also a drop target), the recent projects list with rename/remove, and the "resume project" screen shown when a folder's permission lapsed after a refresh.

## Public API (`index.ts`)
- `WelcomeView` - the start screen (`isLoading`, `onLoadDirectory`, `onOpenRecent`, `onDropFolder`).
- `ResumeProject` - "allow access and resume" screen for a project URL.
- `RenameProjectDialog` - one-field rename dialog (also used by the project menu in `src/app`).

No routes. The screens are mounted by the `project` module.

## Dependencies
`@/core/recent` (recent list), `@/shared/*`. No other feature module.

## Tests
`bun test --timeout=30000 src/features/welcome`

## Removal
Safe to remove once the `project` module and `src/app/layouts/ProjectMenu.tsx` stop importing it; its i18n keys (`welcome.*`, `sorter.resume*`, `toast.recent*`) live in `locales/`.
