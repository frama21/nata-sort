# Feature: inspector

The read-only info panels of the editor's side column: file facts (`MetadataPanel`), the three latest sort
operations (`OperationLog`: per row an icon for Copied/Moved/Failed, the file name with "to <folder>" under it, and
the relative time) and the sort statistics (`Stats`).

| | |
| --- | --- |
| **Routes** | none |
| **Public API** | `index.ts`: `MetadataPanel`, `OperationLog`, `Stats` |
| **Depends on** | `media` (display formatters), `@/core/project`, `@/shared/...` |
| **Depended on by** | `editor` |

`MetadataPanel` (helper `buildMetadataGroups`) and `Stats` (part `KeyValue`) are component folders (helpers and
parts private to them); `OperationLog` is a plain component whose props live in `types/` and whose outcome icons
(`OUTCOMES`) live in `constants/`.

## Tests

```bash
bun test src/features/inspector
```

## Removing it

`editor` renders these three panels. Deleting this module makes `bun check` fail with unresolved
`@/features/inspector` imports there. To remove it, first take the panels out of the editor. Its i18n keys
(`info.*`, `log.*`, `stats.*`, `progress.sortAria`) live in this module's `locales/`.
