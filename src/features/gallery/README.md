# gallery

The photo overview: `GridView` (virtualized grid for bulk selection) and `Filmstrip` (the strip under the viewer),
both built from `Thumbnail` (image, selection check, sort chip, catalog marks, long press on touch).

## Public API (`index.ts`)

- `GridView`, `Filmstrip`

## Layout

- `components/GridView/`, `components/Filmstrip.tsx`, `components/Thumbnail/` (with `ThumbImage`, `useLongPress`).
- `types/` - the props shared by the grid and the strip (`GalleryListProps`), `FolderMeta`, `FilmstripProps`.
- `locales/` - `filmstrip.aria` and `thumb.*` keys.

## Routes

None.

## Dependencies

`@/core/project`, `@/core/catalog` (types), `@/shared/*`. No other feature module.

## Tests

`bun test --timeout=30000 src/features/gallery`

## Removing

Safe once the editor renders neither the grid nor the filmstrip; delete the folder (its locale keys go with it).
