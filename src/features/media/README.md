# Feature: media

Display formatters for media facts, with no UI and no routes. Format detection, metadata extraction and RAW
decoding live in the engine `@/core/media`; this module only turns their values into text for the UI.

| | |
| --- | --- |
| **Routes** | none |
| **Public API** | `index.ts`: `formatFileSize`, `formatDate`, `formatDay`, `formatTimestamp`, `formatDuration`, `formatBitrate`, type `PhotoMetadata` (re-exported from `@/core/media`) |
| **Depends on** | `@/core/media`, `i18next` (month names in the UI language) |
| **Depended on by** | `catalog`, `inspector` (and `editor` through them) |

## Tests

```bash
bun test src/features/media
```

## Removing it

`catalog` and `inspector` import the formatters. Deleting this module makes `bun check` fail with unresolved
`@/features/media` imports there (a build-time failure, not a runtime one). To remove it, first move the formatters into those modules.
