# editor

The sorting workspace shown once a folder is open: the folders panel (with the catalog marks under it), the photo
viewer or grid on the canvas, the filmstrip, the details panel, the progress and status bars, and on phones the
action bar, the sheets and the selection dock. It also renders the filter menu (`FilterPopover`; the top-bar Filter
button that opens it lives in the app shell, `app/layouts/Navbar.tsx`) and the shared-catalog dialogs and banner,
shows the "no photos match" state while the filter hides everything, and owns the grid-only selection keys and the
catalog shortcuts.

## Public API (`index.ts`)

- `EditorView` (props `{ fs: FileSystemHook; closing?: boolean }`) and its props type `EditorViewProps`

## Layout

- `components/EditorView/` - the component, its view-model hooks (`useEditorLayout`, `useEditorModel`,
  `usePhotoWindow`, `useEditorKeys`), helpers, constants, types, and its parts under `components/`
  (`FoldersPanel`, `InfoPanel`, `SingleViewer`, `GridArea`, `SingleStrip`, `PhoneSheets`, `BatchActionBar`,
  `SelectionDock`, `MobileActionBar`, `OneTapSort`, `FilmstripToggle`, `NoMatchState`, `ProgressBar`, `StatusBar`,
  `ExternalChangeBanner`). Helpers: `countUnsorted`, `countByFolder`; constants: `BIG_PHOTO_MP`, `FILMSTRIP_KEPT`.
- `locales/` - the `editor.*`, `batch.*`, `mobile.*`, `progress.*`, `statusbar.*`, `sorter.external*` and
  `filter.empty*` keys, plus `filmstrip.hide` and `filmstrip.show`. (`folder.title` and `folder.addAria`, which
  the editor also uses, are owned by `folders`.)

## Routes

None (the `project` module renders it).

## Dependencies

`@/features/{viewer,gallery,catalog,folders,inspector,shortcuts-help}` (public APIs only), `@/core/*`, `@/shared/*`.

## Tests

`bun test --timeout=30000 src/features/editor`

## Removing

Safe once nothing renders `EditorView`; delete the folder (its locale keys go with it).
