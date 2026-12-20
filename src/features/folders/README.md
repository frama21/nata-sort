# Feature: folders

The sort-folder panel of the editor: copy/cut switch, new-folder field, the folder list (sort the photo being
viewed into a folder, record a shortcut, pick a colour, delete) and the undo / jump-to-unsorted actions.

| | |
| --- | --- |
| **Routes** | none |
| **Public API** | `index.ts`: `FolderManager` (and its props type `FolderManagerProps`) |
| **Depends on** | `@/core/project`, `@/core/folders`, `@/shared/...` |
| **Depended on by** | `editor` |

`FolderManager` is a component folder: `hooks/` (`useFolderManager`, `useShortcutRecorder`), `components/`
(`MoveModeSection`, `AddFolderForm`, `FolderRow`, `FolderColorPopover/`), `types/`, `constants/`. The colour popover
and its parts are private to it.

## Tests

```bash
bun test src/features/folders
```

## Removing it

`editor` renders `FolderManager`. Deleting this module makes `bun check` fail with an unresolved
`@/features/folders` import there. To remove it, first take `FolderManager` out of the editor's side panel. Its
i18n keys (`folder.*`, `shortcut.*`) live in this module's `locales/`.
