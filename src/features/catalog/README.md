# catalog

The shared-catalog UI of NATA: the marks (rating, color label, flag) of the photo in view, the filter menu, and the
dialogs and banner for the shared catalog.

## Public API (`index.ts`)

`CatalogPanel` (desktop marks section), `MarksBar` (phone marks row, over the viewer and in the selection dock;
props `marks`, `writable`, `onAction`), `FilterPopover` (filter menu; its Reset sits beside the title while a
filter is on), `CatalogAmbiguityDialog` (which file is this entry?), `CatalogDamageBanner` (damaged catalog),
`CollectionSyncDialog` (collection changes made in another app).

No routes. The catalog data and actions come from the engines (`@/core/catalog`, `@/core/session`,
`@/core/collections`, types from `@/core/project`); the module only renders them. Its `locales/` hold the
`catalog.*`, `collections.*` and `filter.*` keys and `info.groupCatalog`.

## Dependencies

`@/features/media` (file size and day formatters), `@/shared/...`, `@/core/<engine>` doors.

## Tests

`bun test --timeout=30000 src/features/catalog`

## Removal

Safe to delete once `editor` no longer imports it: `EditorView` (`FilterPopover` and the three dialogs/banner),
`FoldersPanel` (`CatalogPanel`), `SingleViewer` and `SelectionDock` (`MarksBar`). Remove `locales/` with it.
