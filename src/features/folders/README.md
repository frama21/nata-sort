# Feature: folders

The sort-folder panel of the editor: copy/cut switch, new-folder field, the folder list (sort the photo being
viewed into a folder, record a shortcut, pick a colour, delete) and the undo / jump-to-unsorted actions.

| | |
| --- | --- |
| **Routes** | none |
| **Public API** | `index.ts`: `FolderManager` (and its props type `FolderManagerProps`) |
| **Depends on** | `@/core/project`, `@/core/folders`, `@/shared/...`; no other feature module |
| **Depended on by** | `editor` |

`FolderManager` is a component folder: `hooks/` (`useFolderManager`, `useShortcutRecorder`), `components/`
(`MoveModeSection`, `AddFolderForm`, `FolderRow`, `FolderColorPopover/`), `types/`, `constants/`
(`MODIFIER_KEYS`). The colour popover is a component folder of its own (`useColorPopover`, helper `arrowStep` for
the arrow keys over the colour grid, constant `COLOR_GRID_COLUMNS`); it and the other parts are private to
`FolderManager`.

## Tests

```bash
bun test src/features/folders
```

## Removing it

`editor` renders `FolderManager`. Deleting this module makes `bun check` fail with an unresolved
`@/features/folders` import there. To remove it, first take `FolderManager` out of the editor's side panel. Its
i18n keys (`folder.*`, `shortcut.*`, `reserved.catalog`, `toast.folderExists`, `common.undo`) live in this
module's `locales/`; `editor` also uses `folder.title` and `folder.addAria` from them.
