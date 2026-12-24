# viewer

The big photo (or video) of the editor: file name and sort/format badges, an `overlay` slot over the photo's lower
edge (the phone's marks; away while zoomed), zoom (wheel, buttons, double click, pinch), pan,
swipe to step on touch, the desktop hover loupe, previous/next buttons, look-ahead decoding of the photos around it,
and the single-view keyboard (arrows, Space, `U`, Ctrl/Cmd+Z, folder shortcuts).

## Public API (`index.ts`)

- `ContentViewer`

## Layout

- `components/ContentViewer/` - the component, its parts (`ViewerHead`, `ViewerMedia` = the image area: load error,
  video, zoomable photo, decoding skeleton or "no preview"; `ZoomStage`, `LoupeLens`, `PhotoOverlay`,
  `NoPhoto`, `VideoPlayer` = the app's own player on a canvas, for a video the browser cannot play: containers it
  does not open at once, with seek, frame-step, volume and full-screen controls as design-system `Transport`, others after its `<video>` fails or shows no picture; codecs nothing here decodes end in a message naming them; the platform decodes, through
  `DecoderPort.openVideo`), its hooks (`useVideoPlayer`, `usePhotoLoad`, `useLoupe`, `useWarmUp`, `useZoomSync`, `useViewerKeys`), constants (`LIFT`, `WARM_PARALLEL`, `WARMED_KEPT`) and types.
- `hooks/useZoomPan.ts`, `helpers/`, `constants/`, `types/` - zoom and pan logic and the loupe geometry.
- `locales/` - `viewer.*` keys (plus `common.retry`). Props type `ContentViewerProps` is exported from the component
  folder, not from the module `index.ts`.

## Routes

None.

## Dependencies

`@/core/project`, `@/core/folders` (types and reserved shortcut keys), `@/core/ports` (the video player),
`@/features/media` (duration format), `@/shared/*`.

## Tests

`bun test --timeout=30000 src/features/viewer`

## Removing

Safe once the editor no longer renders `ContentViewer`; delete the folder (its locale keys go with it).
