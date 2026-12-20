# catalog

The shared-catalog UI of NATA: the marks (rating, color label, flag) of the photo in view, the filter menu, and the
dialogs and banner for the shared catalog.

## Public API (`index.ts`)

`CatalogPanel` (desktop marks section), `MarksBar` (phone marks row), `FilterPopover` and `FilterSummary` (filter
menu and result count), `CatalogAmbiguityDialog` (which file is this entry?), `CatalogDamageBanner` (damaged catalog),
`CollectionSyncDialog` (collection changes made in another app).

No routes. The catalog data and actions come from the engines (`@/core/catalog`, `@/core/session`,
`@/core/collections`); the module only renders them.

## Dependencies

`@/features/media` (file size and day formatters), `@/shared/...`, `@/core/<engine>` doors.

## Tests

`bun test --timeout=30000 src/features/catalog`

## Removal

Safe to delete once `editor` no longer imports it (`EditorView`, `SelectionDock` use `CatalogPanel`, `MarksBar`,
`FilterPopover`, `FilterSummary` and the three dialogs/banner); remove `locales/` with it.
