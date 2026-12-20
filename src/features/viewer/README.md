# viewer

The big photo (or video) of the editor: file name and sort badges, zoom (wheel, buttons, double click, pinch), pan,
swipe to step on touch, the desktop hover loupe, previous/next buttons, look-ahead decoding of the photos around it,
and the single-view keyboard (arrows, Space, `U`, Ctrl/Cmd+Z, folder shortcuts).

## Public API (`index.ts`)

- `ContentViewer`

## Layout

- `components/ContentViewer/` - the component, its parts (`ViewerHead`, `ZoomStage`, `LoupeLens`, `PhotoOverlay`,
  `NoPhoto`), its hooks (`usePhotoLoad`, `useLoupe`, `useWarmUp`, `useZoomSync`, `useViewerKeys`), constants and types.
- `hooks/useZoomPan.ts`, `helpers/`, `constants/`, `types/` - zoom and pan logic and the loupe geometry.
- `locales/` - `viewer.*` keys (plus `common.retry`).

## Routes

None.

## Dependencies

`@/core/project`, `@/core/folders` (types and reserved shortcut keys), `@/shared/*`. No other feature module.

## Tests

`bun test --timeout=30000 src/features/viewer`

## Removing

Safe once the editor no longer renders `ContentViewer`; delete the folder (its locale keys go with it).
