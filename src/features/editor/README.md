# editor

The sorting workspace shown once a folder is open: the folders panel (with the catalog marks under it), the photo
viewer or grid on the canvas, the filmstrip, the details panel, the progress and status bars, and on phones the
action bar, the sheets and the selection dock. It also renders the filter menu and the shared-catalog dialogs and
banners, and owns the grid-only selection keys and the catalog shortcuts.

## Public API (`index.ts`)

- `EditorView` (props `{ fs: FileSystemHook; closing?: boolean }`)

## Layout

- `components/EditorView/` - the component, its view-model hooks (`useEditorLayout`, `useEditorModel`,
  `usePhotoWindow`, `useEditorKeys`), helpers, constants, types, and its parts under `components/`
  (`FoldersPanel`, `InfoPanel`, `SingleViewer`, `GridArea`, `SingleStrip`, `PhoneSheets`, `BatchActionBar`,
  `SelectionDock`, `MobileActionBar`, `OneTapSort`, `ProgressBar`, `StatusBar`, `ExternalChangeBanner`, ...).
- `locales/` - the `editor.*`, `batch.*`, `mobile.*`, `progress.*`, `statusbar.*`, `sorter.external*` and
  `filter.empty*` keys, plus `folder.title`, `folder.addAria`, `filmstrip.hide` and `filmstrip.show`.

## Routes

None (the `project` module renders it).

## Dependencies

`@/features/{viewer,gallery,catalog,folders,inspector,shortcuts-help}` (public APIs only), `@/core/*`, `@/shared/*`.

## Tests

`bun test --timeout=30000 src/features/editor`

## Removing

Safe once nothing renders `EditorView`; delete the folder (its locale keys go with it).
