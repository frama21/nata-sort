# NATA — Technical Design Document (TDD)

The deep engineering reference for NATA: every module, data structure, control flow, concurrency guarantee, performance limit, and deployment detail, grounded in the actual source.

Version 2.12.0 · Last updated 2026-12-24 · Status: Living document

> **Guiding principles.** This document and the codebase follow six code principles — **Clean Code**, **YAGNI**, **DRY**, **KISS**, **Semantic** naming/HTML, and **A11y** (accessibility). The technical design keeps modules small and single-purpose (Clean Code/KISS), shares logic through one helper per concern (DRY), and models the domain with meaningful types (Semantic). Full definitions: **[PRINCIPLES.md](PRINCIPLES.md)**.

---

## 1. Purpose & audience

This document is the authoritative **technical design** for NATA. It exists so that a contributor can understand *how* the app is built — not just what it does — and change it safely.

Read this document when you need to:

- understand the responsibilities and public contract of a specific module;
- reason about the concurrency model (why writes can't interleave, why RAW decodes can't stampede);
- change the persisted database schema, the RAW-decode pipeline, or the metadata extraction path;
- reproduce, harden, or debug the container deployment and its security headers.

**Audience:** maintainers and contributors comfortable with React, TypeScript, the browser File System Access API, and container deployment. It assumes familiarity with the concepts introduced in [ARCHITECTURE.md](ARCHITECTURE.md); the visual/interaction layer is specified in [DESIGN.md](DESIGN.md); the threat model and control set live in [SECURITY.md](SECURITY.md). This document goes one level deeper than all three and cross-links back to them rather than repeating them.

> Scope note. The **code, comments, README, and CHANGELOG are English**; the **user-facing UI copy is English (default) and Indonesian** (`src/**/locales/{en,id}.json`, English fallback, the choice is remembered in `localStorage`). Where this document quotes an Indonesian string, that is intentional, not a typo.

---

## 2. System context

NATA is a **100% client-side** photo & video sorter. It runs entirely in a Chromium-based browser and touches the filesystem only through the user-granted [File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_Access_API) (`window.showDirectoryPicker`). There is **no backend, no telemetry, and no network egress** for user data: nothing is uploaded, and every byte of every photo is read, decoded, and written locally.

The only server in the system is a **static file server** that ships the compiled SPA. It never sees a user's photos — it serves HTML, JS, CSS, and WASM, and nothing more.

```mermaid
flowchart LR
  subgraph Browser["Chromium browser (Chrome / Edge / Opera)"]
    App["NATA SPA<br/>React 19 + TS"]
    FSAA["File System Access API"]
    WASM["WASM workers<br/>NATA engines: LibRaw · FFmpeg · JPEG 2000 · JPEG XL · VC-5"]
    SW["Service Worker<br/>(Workbox precache)"]
    App --> FSAA
    App --> WASM
    App --> SW
  end

  subgraph Disk["User's local disk"]
    Folder["Chosen folder"]
    DB[(".nata-sort-db.json")]
    Sub["Sort sub-folders 1..9"]
    Folder --> DB
    Folder --> Sub
  end

  subgraph Edge["Deployment (no user data)"]
    TLS["TLS terminator<br/>(Cloudflare / LB / Caddy)"]
    Server["nginx (unprivileged)<br/>static server :8080"]
    TLS --> Server
  end

  FSAA <-->|"read / write<br/>(user-granted)"| Folder
  Server -.->|"one-time: HTML/JS/CSS/WASM<br/>then offline via SW"| App
```

**Runtime requirements.** A Chromium-based browser (Chrome / Edge / Opera). Firefox and Safari do **not** implement `showDirectoryPicker`, so the app cannot function there and surfaces a clear error (`toast.browserUnsupported`: "Your browser does not support the File System Access API", or in Indonesian "Browser tidak mendukung File System Access API").

**End-to-end workflow.**

1. The user opens a local folder via the OS picker.
2. The app scans the **top level only** (non-recursive) for supported images & videos.
3. Files are ordered **chronologically** by capture date/time, falling back to `File.lastModified`.
4. The user previews each file and assigns it to a numbered sort sub-folder with single-key shortcuts (`1`–`9`).
5. Files are **copied** (default) or **moved / cut** into sub-folders created inside the opened folder.
6. All session state is auto-persisted to `.nata-sort-db.json` in the opened folder, so reopening the same folder restores the session.

---

## 3. Tech stack & versions

| Layer | Technology | Version | Role |
|---|---|---|---|
| UI framework | React + React DOM | `^19.3.1` | Component model, StrictMode |
| Language | TypeScript | `~7.1.2` | Types, `bun check` project build |
| Bundler / dev server | Vite (rolldown) | `^8.4.0` | Build + HMR |
| Styling | Tailwind CSS | `^4.3.5` (`@tailwindcss/vite`) | Utility CSS, OKLCH tokens |
| Styling helpers | `tailwind-merge`, `clsx`, `class-variance-authority` | `^3.7.1` / `^2.1.1` / `^0.7.1` | Class merging, variants |
| UI primitives | Base UI (`@base-ui/react`) wrapped in `src/shared/components/ui` | `1.9.0` | Dialog, tabs, tooltip, select, switch; no Radix, no shadcn |
| Routing | `react-router` | `^8.5.3` | Route composition in `src/app/routes` |
| i18n | `i18next`, `react-i18next`, `i18next-browser-languagedetector` | `^27.2.10` / `^18.0.3` / `^8.3.1` | English + Indonesian UI |
| Icons | `lucide-react` | `^1.82.0` | Icon set |
| State | `zustand` | `^5.1.0` | UI stores in `src/shared/stores` (status, project, MCP, PWA, settings dialog, shortcut hints, view mode). The sorter session itself is a framework-free store in `src/core/session/helpers/store.helpers.ts`. |
| Image EXIF | `exifreader` | `^4.56.0` | Image metadata (patched, see [SECURITY.md](SECURITY.md)) |
| Decoding engines | NATA's builds in `app/platform/engines` (`scripts/engines`) | LibRaw 0.22.1, FFmpeg 9.1, hayro-jpeg2000 0.6.0, jxl-rs 0.8.0, GoPro VC-5 | RAW, video (free codecs), JPEG 2000, JPEG XL, GoPro RAW (WASM, in workers) |
| TIFF decode | `geotiff` | `^3.0.5` | TIFF previews (JavaScript, in a worker) |
| PWA | `vite-plugin-pwa` (Workbox) | `^2.0.0` | Service worker, offline |
| Virtualization | `@tanstack/react-virtual` | `^3.14.28` | Virtual grid and filmstrip |
| Utilities | `lodash.debounce` | `^4.0.8` | Debounce |
| Test | `bun test` (happy-dom via `@happy-dom/global-registrator`, Testing Library), Playwright | `1.5.0` / `~1.65.1` | Unit, integration, MCP, and E2E tests (§14) |
| Lint / format | oxlint, `bun fmt` | `~1.95.0` / bun | Lint with custom rules in `oxlint/plugin.ts` (`nata/require-jsdoc`, `nata/check-param-names`) and `oxlint/structure.ts` (`nata/structure`); formatter options in `bunfig.toml` |
| Static analysis | SonarQube Community (dev profile only), `sonarsource/sonar-scanner-cli` | image tags in `docker-compose.yml` | Code smells, duplication, coverage; `bun run sonar` (§14) |
| **Server** | nginx (`nginxinc/nginx-unprivileged:alpine`) | image tag | Static HTTP server, security headers, gzip |
| Build | bun | `1.5.0` (`oven/bun:1.5.0-alpine`, build stage only; no Node) | Build |
| Package manager | bun | `1.5.0`+ (`bun.lock`) | Frontend deps |

Build orchestration is `bun run build` → `bun check --no-script -b && vite build && bun scripts/build-mcp.ts` (typecheck of four projects: app, node, mcp, core). See [§13 Build pipeline](#13-build-pipeline).

---

## 4. Module-by-module technical design

The code has three layers (see [ARCHITECTURE.md](ARCHITECTURE.md)). **`src/core`** is the headless engine: pure TypeScript with no React, zustand-react, i18next or DOM (`tsconfig.core.json` has no DOM lib). Code outside `core` reaches it only through each engine's door, `@/core/<engine>` (enforced by `scripts/check-architecture.ts` and oxlint). **`src/app`** is the adapter: it hands the engine its browser ports (`app/platform/*`, `app/session/install.ts`) and binds the session to React (`app/binding/useSessionFacade.ts`, `app/routes/SessionLayout.tsx` + `with-session.tsx`). **`src/features/*`** is UI only; `WelcomePage` and `ProjectPage` receive the `session` by props.

The engine's single source of truth is [`createSession()`](../src/core/session/services/session.service.ts), which owns all sorter state and orchestrates the stateless services: the project DB ([`project-db.store.ts`](../src/core/db/stores/project-db.store.ts)), metadata ([`metadata.service.ts`](../src/core/media/services/metadata.service.ts)), file operations ([`file-ops.service.ts`](../src/core/files/services/file-ops.service.ts)), the shared catalog (`src/core/catalog/`), the **format registry** ([`file-formats.helpers.ts`](../src/core/media/helpers/file-formats.helpers.ts)) and the **name validator** ([`folder-name.helpers.ts`](../src/core/folders/helpers/folder-name.helpers.ts)). What only a browser can do reaches it through ports (`FolderPort`, `KeyValuePort`, `RecordStorePort`, `DecoderPort`, set once by `configureCore`): the RAW decoder is [`raw-decoder.ts`](../src/app/platform/raw-decoder.ts) in `app/platform`. The transient toast store stays in the UI ([`statusStore`](../src/shared/stores/status.store.ts)); the engine reports with `Notice` codes that the app turns into toasts (`app/session/notices.ts`). See [ARCHITECTURE.md](ARCHITECTURE.md) for the component composition; this section documents the internals.

**Module layout (checked, not a convention).** Every engine folder under `src/core` and every feature module under `src/features` is flat: one folder per kind of content (`constants`, `types`, `helpers`, `schemas`, `services`, `stores`, `contexts`, `hooks`; features add `components`, `pages`, `locales`, `tests`), one suffixed file per topic (`<topic>.<kind>.ts`, kebab-case topic; hooks are `useXxx.ts`), a barrel `index.ts` in every folder that only re-exports names (never `export *`), and imports only through barrels. Layers point one way (constants/types → helpers → schemas/services → contexts/stores → hooks → components → pages), files stay under 300 lines (pages under 120), pure layers import no React, and engine files use explicit `.ts` extensions on relative imports so Node type stripping can run the core. `bun run check:structure` (`scripts/check-structure.ts`, with `structure-rules.ts`, `structure-core.ts` and `structure-feature.ts`) enforces the file-level rules and the oxlint rule `nata/structure` (`oxlint/structure.ts`) the ones that need the syntax tree; `scripts/check-architecture.ts` enforces the layer rules and the core doors. Path names in this document follow that scheme (for example `project-db.store.ts`, `metadata.service.ts`, `file-formats.helpers.ts`).

```mermaid
flowchart TD
  App["React Router routes<br/>(src/app/routes + features/{welcome,project}/routes.ts)<br/>WelcomePage, ProjectPage (session by props)"] --> Bind["useSessionFacade() — binding (src/app)"]
  Bind --> Hook["createSession() — engine (src/core/session)"]
  Hook --> DB["dbService"]
  Hook --> EXIF["exifService"]
  Hook -.->|"DecoderPort"| RAW["rawDecoder (app/platform)"]
  Hook --> FMT["fileFormats"]
  Hook --> NAME["validateFolderName"]
  Hook -.->|"Notice codes"| STATUS["statusStore (toasts, src/shared/stores)"]
  EXIF --> FMT
```

### 4.1 `createSession` — the session engine

[`src/core/session/services/session.service.ts`](../src/core/session/services/session.service.ts) (about 130 lines) is the single source of truth, and only **composes** the services of the topics. `createSession()` returns a `Session` ([`session.types.ts`](../src/core/session/types/session.types.ts)): `getState()`, `subscribe(listener)`, `actions`, `subscribeEvents(listener)`, `flush()` and `dispose()`. It builds one store and one `SessionContext` (`get`, `set`, `watch`, `emit`, and the runtime `rt` that holds the non-serializable folder handles and the in-flight queues), then creates the topic services in an order that matters (a service needs the ones it uses, and watchers run in registration order: the navigation counter first, its readers after). Together they own **all** sorter state and orchestrate directory loading, chronological sorting, folder management, the copy/cut assign operation (single and batch), undo, navigation, selection, the view filter, the shared catalog (marks, ambiguities, collection sync), lazy metadata extraction, RAW decode, and DB persistence. None touches React, the DOM or i18next: they say things with codes (`Notice`, `SessionError`), and the platform-only work (haptics, blob-URL revocation) goes out as `SessionEvent`s.

| Service (`src/core/session/services/*.service.ts`) | Topic |
|---|---|
| `notice` | Notices with codes (`tell`), the `error` of the state, why the catalog was not changed. |
| `navigation` | The move counter `navEpoch` and `navDirection` that make work for an older photo stale; `navigatePhoto`, `goToIndex`, `jumpToNextUnsorted`. |
| `project-open`, `project-scan`, `project-lifecycle` | Open or restore a project (§7), scan and order the folder, external DB change, window focus, rename, move mode, close. |
| `folders`, `assign`, `undo`, `selection` | Sort-folder management; copy/cut of one photo or a batch; undo; multi-select. |
| `marks` (+ `filter`), `catalog-sync`, `catalog-moves`, `collection-sync`, `collection-apply` | The view filter and catalog marks; reading the shared catalog; following a cut in the catalog; folder collections in both directions. |
| `metadata` | Lazy metadata for the photos in the navigation window (`navWindow`); debounced persist. |
| `raw-preview`, `raw-queue`, `raw-thumbnails` | RAW previews: embedded JPEG first, the full libraw decode on demand; the work queue and eviction; background thumbnails. |

The state container is [`store.helpers.ts`](../src/core/session/helpers/store.helpers.ts): plain immutable state, `set`, notifications coalesced to one per tick, and `watch(deps, run)` (what a React effect did, without React). The React side is [`app/binding/useSessionFacade.ts`](../src/app/binding/useSessionFacade.ts): one session per mount of the project page, read with `useSyncExternalStore`, handed to the page as the `FileSystemHook` facade (`src/shared/types/file-system.types.ts`), and `dispose()`d on unmount. Pure derivations live in [`selectors.helpers.ts`](../src/core/session/helpers/selectors.helpers.ts) and [`filter.helpers.ts`](../src/core/session/helpers/filter.helpers.ts); `navWindow` and `trackNav` (`window.helpers.ts`) decide which photos to prepare around the one in view.

#### 4.1.1 State — `SessionState`

Key fields (full list in `session.types.ts`):

| Field | Type | Meaning |
|---|---|---|
| `photos` | `PhotoFile[]` | The scanned, chronologically-sorted files. |
| `currentIndex`, `navEpoch`, `navDirection` | `number`, `number`, `"forward" \| "backward"` | Index of the currently-previewed file; a counter bumped on every move (so work for an older photo can be dropped) and the way the user is travelling. |
| `folders` | `SortFolder[]` | The sort sub-folders (with live `dirHandle`). |
| `sortedPhotos` | `SortedMapping` | `{ [fileName]: folderId }`. |
| `isLoading` / `error` | `boolean` / `SessionError \| null` | Busy flag; the error as an i18n key plus values (`text` for an unexpected failure). |
| `moveMode` | `MoveMode` | `"copy"` (default) or `"cut"`. |
| `operations` | `SortOperation[]` | Recent operation log (mirrors DB, capped at 50). |
| `undoStack` | `UndoEntry[]` | Capped at `MAX_UNDO` (20). An entry is `{ items: UndoItem[], anchorIndex }`: one sort, one batch, or one reject. |
| `rawPreviewUrls`, `rawThumbUrls`, `isDecodingRaw`, `rawFailedKeys`, `rawRetryTick` | | Decoded RAW previews and small thumbnails, the in-flight flag, and the keys whose decode failed (offered a retry). |
| `metadataByKey` | `Map<string, PhotoMetadata>` | Lazily-extracted metadata. |
| `selectedKeys`, `sortingKeys`, `pinned`, `filter` | | Multi-select, copies in flight, photos kept in view after a mark, the per-project view filter. |
| `marksByPath`, `movedPaths`, `catalogAmbiguities`, `catalogWritable`, `catalogDamage`, `collectionPlan` | | The shared catalog: marks, where a cut put a photo, files to re-match, write access, a damaged-file banner, and a pending folder-collection change from another app. |
| `externalChange` | `boolean` | The project DB changed outside NATA while NATA held unsaved work. |
| `projectName`, `projectId` | | Folder (or renamed recent) name and its recent-projects id. |

#### 4.1.2 Actions — `SessionActions`

| Group | Actions |
|---|---|
| Project | `openFolder(folder \| Promise<folder>)`, `openRecentProject(id)`, `renameProject`, `closeProject()`, `getRootHandle()`, `windowFocused()`, `reloadExternal()`, `keepMine()` |
| Folders | `addFolder(name)`, `removeFolder(id)`, `setFolderColor`, `setFolderShortcut` |
| Sorting | `assignPhotoToFolder(index, folderId)`, `batchAssignToFolder(folderId)`, `sortPhotosTo(keys, folderId, mode, onProgress?)`, `undoLastOperation()`, `setMoveMode(mode)` |
| Navigation and selection | `navigatePhoto`, `goToIndex`, `jumpToNextUnsorted`, `setFilter`, `toggleSelect`, `selectOnly`, `selectRangeTo`, `clearSelection`, `toggleSelectAll` |
| Catalog | `applyCatalogAction`, `setMarksOf`, `resolveCatalogAmbiguity`, `deferCatalogAmbiguities`, `recoverCatalog`, `dismissCatalogDamage`, `applyCollectionChanges` |
| Preview | `recreatePreviewUrl(key)`, `retryRawDecode(key)`, `requestFullRaw(key)`, `clearError()` |

`openFolder` takes a `FolderPort`: the browser adapter hands a native `FileSystemDirectoryHandle` over as it is, a Node adapter ([`mcp/node-folder.ts`](../mcp/node-folder.ts), over `node:fs`) and the in-memory fake of the tests implement the same interface.

#### 4.1.3 Internal state (the runtime `rt`, no re-render)

`createRuntime()` ([`session-runtime.helpers.ts`](../src/core/session/helpers/session-runtime.helpers.ts)) makes one `SessionRuntime` per session; its fields are not part of the observable state.

| Field | Purpose |
|---|---|
| `rootHandle`, `folderDirHandles` | The opened root folder and live handles of the sort folders (handles are not serialized to the DB). |
| `rawDecodeQueue`, `rawInFlight`, `rawPreviewKeys`, `rawEmbeddedDone`, `rawSoft`, `rawFullKeys`, `failedRawDecodes` | RAW decodes in flight (dedup), the previews already decoded (skip), the ones that stayed soft, the ones decoded in full, and the failures (no automatic retry). |
| `rawThumbQueue`, `rawThumbKeys`, `rawThumbEpoch`, `rawThumbsInView` | The small thumbnails decoded in the background (3 at a time, each key tried once), the count of clears that makes older decodes stale, and the photos on screen. |
| `metaQueue`, `rawDimsDone`, `metadataCache` | Metadata extractions in flight, RAW files whose real dimensions were read, and the cache mirrored to the DB. |
| `sortingSet`, `undoing`, `selectionAnchor`, `keepView` | Copies in flight, an undo running, the shift-click anchor, the photos kept in view after a mark. |
| `snapshots`, `collectionsReady`, `collectionRunning`, `collectionTimer`, `removedCollections`, `dropPaths`, `catalogMoves`, `catalogNoticeShown` | Folder-collection sync and catalog-move bookkeeping. |

Handles and `File` objects are **deliberately kept out of the state's serializable parts and out of the DB** — they are non-serializable and can go stale after a move. The stable `key` (the file name) is the bridge between serializable state and the live handles.

#### 4.1.4 Watchers

Where the pre-2.9 hook wired React effects, the services register `watch(...)`ers on the store, all keyed on the move counter so stale work is dropped:

1. **Lazy metadata extraction** (`metadata.service.ts`). Keyed on `[currentIndex, photos, metadataByKey, navEpoch]`. For the photos of `navWindow(...)` (the photo in view, the next one in the direction of travel, the one behind, then up to `AHEAD` = 3 ahead; photos the filter hides are skipped), if metadata is not present or in flight it runs `extractMetadata`, writes `metadataByKey` and the cache, and schedules a debounced DB persist (`persistMetadata`, `lodash.debounce`, `METADATA_PERSIST_DEBOUNCE_MS` = 1500). Files the decoder reads and videos get a second pass when their size is not known yet (`rawDimsDone`). A cancelled flag in the cleanup guards stale results.
2. **Quick previews** (`raw-queue.service.ts`; RAW, HEIC, TIFF, JPEG 2000, and JPEG XL where the browser lacks it). Keyed on `[currentIndex, photos, rawRetryTick, navEpoch, navDirection]`. The photo in view has a lane of its own; the rest of the window is decoded one at a time, most urgent first, and no neighbour starts while the photo in view still waits. Each decode calls `coreConfig().decoder?.decodeRaw(file)` (the `DecoderPort`) and stores the URL, or marks the key failed. A second watcher revokes preview URLs further than `RAW_KEPT_AROUND` (12) photos from the one in view (the key is forgotten, so the photo decodes again when the user comes back).
3. **Full decode** (`raw-preview.service.ts`). A photo that stayed in view for `FULL_RAW_DELAY_MS` (250 ms) with a preview that is not sharp (a RAW preview narrower than 800 px, or none), or one the viewer asks for (`requestFullRaw`, when the user zooms in), is decoded in full (`decodeRaw(file, { full: true })`).
4. **Thumbnails** (`raw-thumbnails.service.ts`). Keyed on `[photos]`: thumbnails of every file that needs one (`needsThumbnail`: the decoded formats and video) in the background, `RAW_THUMB_CONCURRENCY` = 3 at a time, photos on screen first, then those nearest the current one, each key attempted once. A decode outlives a new photo list and is dropped only if its photo is gone.
5. **Folder collections** (`collection-sync.service.ts`): two watchers keep each sort folder's collection in the shared catalog in step with its directory; quick sorts in a row are written once after `COLLECTION_SYNC_DELAY_MS` (400).

`dispose()` revokes all URLs (through the `photoUrlsCleared` event), flushes the pending metadata write, cancels the collection-sync timer and the watchers. The same URL revocation runs when a project is closed or another folder is opened.

#### 4.1.5 Pure file-operation helpers

[`src/core/files/services/file-ops.service.ts`](../src/core/files/services/file-ops.service.ts) holds the handle-level helpers (no state), now over `FolderPort`:

- `getUniqueFileName(dir, name)` — collision-safe naming: returns `name` if free, else appends `_1`, `_2`, … before the extension until free. **Copies/moves never silently overwrite.**
- `writeFileTo(dir, name, file)` — `getFileHandle({create:true})` → `createWritable` → `write` → `close`.
- `moveFileHandle(handle, destDir, destName, sourceDir, sourceName)` — uses the **native `handle.move()`** when available and working, else falls back to **copy-then-delete** (`writeFileTo` then `sourceDir.removeEntry`).
- `applyAssign(photo, targetDir, mode, rootDir)` — the copy/cut of one photo into a sort folder, returning the created name and the file's handle at its final location.
- `clearSortFolder(root, dir, mode, cutNames)` — when a sort folder is removed: deletes copies, moves cut files back to the root (never overwriting), and removes the directory only if nothing else is in it. Subfolders and other files are never touched.

### 4.2 `dbService` — persisted project state

> Reads and writes go through `FolderPort`, so the same code serves the browser tab and the MCP server without a tab.

The DB code in `src/core/db` is the only code that reads or writes `.nata-sort-db.json`, split by kind: [`stores/project-db.store.ts`](../src/core/db/stores/project-db.store.ts) (the public mutators below), [`stores/db-session.store.ts`](../src/core/db/stores/db-session.store.ts) (the write chain, the read-only mark, the external-change detection), [`services/db-file.service.ts`](../src/core/db/services/db-file.service.ts) (`loadProjectState`, `keepUnreadableDatabase`, `writeDatabaseFile`) and [`helpers/db-state.helpers.ts`](../src/core/db/helpers/db-state.helpers.ts) (`isValidState`, `sanitizeState`, `safeRecord`). Every mutation is a **read-modify-write** of that single file.

#### 4.2.1 Public API

| Function | Signature | Purpose |
|---|---|---|
| `initProjectDatabase` | `(dir) => Promise<CompleteProjectState>` | Load existing DB, or create & return a fresh one. |
| `updateDatabaseAfterOperation` | `(dir, update) => Promise<void>` | Persist a sort/undo: new `sortedPhotos`, `currentIndex`, optional `operation`, recomputed stats. |
| `updateDatabaseFolders` | `(dir, folders) => Promise<void>` | Persist folder add/remove (handle-free folder records). |
| `updateDatabaseMode` | `(dir, moveMode) => Promise<void>` | Persist copy/cut mode. |
| `updateDatabaseMetadata` | `(dir, cache) => Promise<void>` | Persist the per-file metadata cache (debounced by caller). |
| `updateDatabaseCollections` | `(dir, snapshots) => Promise<void>` | Persist what NATA last wrote for each folder's collection in the shared catalog. |
| `loadProjectState` | `(dir) => Promise<CompleteProjectState \| null \| sentinel>` | Read + validate + sanitize; `null` on missing/corrupt/incompatible, a sentinel when the file must not be replaced (newer major version, or an unusable file that could not be copied aside). |

Constants: `DB_FILENAME = ".nata-sort-db.json"` (older names are still read), `DB_VERSION = "2.0"`, `MAX_OPERATIONS = 50`, `MAX_SORTED_ENTRIES = MAX_METADATA_ENTRIES = 100_000`, `MAX_FOLDERS = 1_000`, `MAX_COLLECTION_FILES = 100_000`. `dbChangedOutside`, `acceptDbOnDisk` and `holdDbAutosave` (in `db-session.store.ts`) detect a change made outside NATA (the "project changed" banner) and pause autosave while it is shown. When the file is from a newer major version or could not be copied aside, `initProjectDatabase` marks the folder read-only for the session (`setReadOnlyFor`), works from memory and never replaces the file.

#### 4.2.2 Write-serialization chain

Because every write is a read-modify-write of the same file, running two concurrently (e.g. the user **holds down** a shortcut key, or metadata persistence overlaps an assign) would interleave reads and writes and **silently drop updates**. All writes are therefore funneled through a **single promise chain** so they execute strictly one at a time:

```ts
let writeChain: Promise<unknown> = Promise.resolve();

const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
  const run = writeChain.then(task, task);   // run after the previous task, success OR failure
  writeChain = run.then(() => undefined, () => undefined); // keep the chain alive past rejections
  return run;
};
```

`enqueue` and `writeChain` live in `db-session.store.ts`. Every public mutator (`initProjectDatabase`, `updateDatabaseAfterOperation`, `updateDatabaseFolders`, `updateDatabaseMode`, `updateDatabaseMetadata`, `updateDatabaseCollections`) wraps its body in `enqueue(...)`. The `.then(task, task)` form runs the next task whether the previous resolved or rejected; the follow-up `.then(noop, noop)` ensures one failed write never poisons the chain. This is the app's core concurrency guarantee for persistence — see [§9 Concurrency model](#9-concurrency-model).

#### 4.2.3 Validation & `sanitizeState`

The DB file lives **inside the user's chosen folder**, so it is untrusted input: it may be corrupt, an old version, or crafted by whoever can write to that folder. `loadProjectState` never throws; it degrades to `null` (which triggers a fresh DB and a visible warning toast) and passes anything valid through `sanitizeState`. An unusable file is first copied aside as `.nata-sort-db.unreadable-<timestamp>.json` (`keepUnreadableDatabase`); if that copy fails, the file is left alone and not replaced this session.

The load path is:

1. **Read** `.nata-sort-db.json` (then the legacy names `nata-sort-db.json`, `nata-photo-db.json`, `photo-sorter-db.json`). Missing file → `return null` (normal on first open, no warning).
2. **Parse** JSON. Parse error → notice `toast.dbCorrupt` ("Database rusak, dibuat ulang" in Indonesian), keep a copy, return `null`.
3. **Shape check** (`isValidState`): requires `version:string`, `folders:array`, `sortedPhotos:object!=null`, `operations:array`. Fail → notice `toast.dbInvalid`, keep a copy, return `null`.
4. **Version check**: a newer major version → warn in the console and leave the file untouched (read-only for this session); `parsed.version !== "2.0"` otherwise → notice `toast.dbIncompatible` (with the version), keep a copy, return `null`.
5. **Sanitize** and return.

`sanitizeState` hardens against **prototype pollution** and **unbounded memory**:

- `safeRecord(input, valueOk, max)` copies a string-keyed record into a **null-prototype object** (`Object.create(null)`), skipping the `DANGEROUS_KEYS` set (`__proto__`, `constructor`, `prototype`), skipping values that fail the type guard, and stopping at `max` entries.
- `sortedPhotos` → `safeRecord(... string values, 100_000)`.
- `metadataCache` → `safeRecord(... object values, 100_000)`.
- `folders` → filtered to objects with `string id` + a plausible `string name` (non-empty, at most 255 characters, not `.`/`..`, no path separator or control character), sliced to `MAX_FOLDERS` (1000); each `color` is normalized (`normalizeFolderColor`) to a preset `bg-folder-1`…`7`, a canonical `#rrggbb`, or the legacy neutral `bg-folder-8`.
- `collectionSnapshots` → `safeRecord` of `{ name, fileIds[] }` values (at most `MAX_COLLECTION_FILES` ids each).
- `operations` → last `MAX_OPERATIONS` (50).
- `moveMode` → coerced to `"cut"` only if exactly `"cut"`, else `"copy"`.
- `currentIndex` → `Math.floor` of a finite `>= 0` number, else `0`.

See [SECURITY.md](SECURITY.md) for the rationale and threat model behind these controls.

#### 4.2.4 Atomic-ish write

`writeDatabaseFile` (`db-file.service.ts`) uses `getFileHandle({create:true})` → `createWritable()` → `write(JSON.stringify(state, null, 2))` → `close()`. The `createWritable`/`close` pair is the browser's atomic-swap primitive (the temp buffer is committed on `close`), so a partially-written file is not left in place on success.

### 4.3 `exifService` — metadata extraction & date parsing

[`src/core/media/services/metadata.service.ts`](../src/core/media/services/metadata.service.ts) exposes `extractMetadata(file, deep = false)`; `parseCaptureDate` and the small parsers (`toNum`, `str`, `desc`, `megapixelsFrom`) are in [`helpers/metadata.helpers.ts`](../src/core/media/helpers/metadata.helpers.ts). The display formatters (`formatFileSize`, `formatDate`, `formatDay`, `formatTimestamp`, `formatDuration`, `formatBitrate`) are UI-only and live in [`src/features/media/helpers/metadata-format.helpers.ts`](../src/features/media/helpers/metadata-format.helpers.ts).

`extractMetadata` dispatches on category (image vs video) and **always returns a `PhotoMetadata`** — on any failure it returns a default `{ fileSize, megapixels: 0, dimensions: {0,0}, isVideo }` and logs a warning. It never throws into the caller. With `deep = true` (the on-demand pass for the viewed photo) a RAW file gets its real sensor dimensions from `DecoderPort.rawDimensions`, because EXIF only gives the embedded thumbnail's size; the bulk folder scan uses `deep = false`.

**Image path (`extractImageMetadata`).** Reads **only the first 2 MB** (`MAX_HEADER_BYTES`) via `file.slice(0, MAX_HEADER_BYTES)` — EXIF lives in the header, so a huge RAW/TIFF never gets pulled fully into memory. It parses with `ExifReader.load(buffer, { async: true, expanded: true })`, then extracts, with layered fallbacks:

- **Dimensions**: `file "Image Width/Height"` → `exif.PixelX/YDimension` → `exif.ImageWidth/ImageLength` → `0`.
- **Megapixels**: `round(w*h/1e6 * 10)/10`.
- **Camera**: `Make`, `Model`.
- **Lens**: `LensModel` → `Lens` → `LensSpecification` → `LensMake`.
- **ISO**: `ISOSpeedRatings` → `PhotographicSensitivity` → `ISOSpeed`.
- **Exposure**: `ExposureTime`/`ShutterSpeedValue`, `FNumber`/`ApertureValue`/`MaxApertureValue`, `FocalLength`/`FocalLengthIn35mmFilm`.
- **Date**: `DateTimeOriginal` → `DateTimeDigitized` → `DateTime`.

Two small helpers do the heavy lifting: `toNum` (first positive number from number/string/array), `str`/`desc` (first non-empty trimmed string / tag `description`, ignoring `"Undefined"`).

**Video path.** `extractMetadata` asks `DecoderPort.videoInfo(file)` (the video engine in a worker, §4.4.2) and maps the answer with `videoMetadata` (`helpers/video.helpers.ts`): duration, dimensions and megapixels, frame rate, codec names, bitrate, and camera and date from the container's tags (`com.apple.quicktime.*`, `make`/`model`, `com.android.*`, `creation_time`, `date`). A video that cannot be opened keeps the default metadata. A video cached without a size is read again.

**Date parsing (`parseFlexibleDate` → `parseCaptureDate`).** `parseCaptureDate` is the chronological sort key. `parseFlexibleDate` normalizes the many shapes EXIF and video containers emit:

- strips a leading timezone token like `"UTC "`;
- if the string contains `T`, tries ISO parsing directly;
- otherwise splits into date/time, converts EXIF colon dates (`"2023:01:02"`) to dashes, and builds `"YYYY-MM-DDThh:mm:ss"`;
- last resort: hands the raw string to `new Date(...)`.

Returns `null` when unparseable — the caller then falls back to `File.lastModified`.

### 4.4 `rawDecoder` — the RAW preview pipeline

[`src/app/platform/raw-decoder.ts`](../src/app/platform/raw-decoder.ts) is the RAW part of the browser adapter behind the engine's `DecoderPort` (`app/platform/decoder.ts`, installed by `installBrowserPlatform`, which sends each file by format to this module, to `image-decoder.ts` or to the video modules, see §4.4.1 and §4.4.2). It works with [`raw-embedded.ts`](../src/app/platform/raw-embedded.ts) (JPEG scanning, header sizes, EXIF orientation, the scaled decode), [`worker-pool.ts`](../src/app/platform/worker-pool.ts) and [`raw-preview.worker.ts`](../src/app/platform/raw-preview.worker.ts). The pipeline is bounded and **embedded-first**: the camera's embedded JPEG is the normal result, and the slow libraw sensor decode runs only when asked for.

Constants: `MAX_FULL_DECODE_BYTES = 80 MB`, `SHARP_PREVIEW_MIN_WIDTH = 800`, `MAX_CANDIDATE_BYTES = 40 MB` (in `raw-embedded.ts`), `MAX_PREVIEW_DIM = 2048`, `MAX_FULL_DIM = 4096`, `RAW_THUMB_DIM = 512`, `LIBRAW_TIMEOUT_MS = 20000`.

**Exports**

- `decodeRawImage(file, opts?: { full?: boolean }): Promise<{ url: string; sharp: boolean } | null>` — `sharp` is true when the embedded preview was at least 800 px wide.
- `decodeRawThumbnail(file): Promise<string | null>` — the filmstrip/grid thumbnail: the same embedded preview re-encoded to 512 px. A RAW without one is decoded by libraw, one at a time, up to 80 MB.
- `getRawDimensions(file)` — the real pixel size, read from the largest embedded JPEG (EXIF only gives the tiny thumbnail's size), turned on its side when the EXIF orientation is 5–8. When a file has no embedded JPEG, or one much smaller than the sensor image, LibRaw reads the sensor size from the metadata (files up to 256 MB).

**Pipeline (`decodeRawImage`):**

1. `extractEmbeddedPreview(file)` scans the file bytes for JPEG **SOI markers** (`FF D8 FF`). Each span from an SOI to the next SOI outside its own header segments (or EOF), capped at `MAX_CANDIDATE_BYTES` (40 MB), is a candidate. Candidates are **ranked by the size named in their own JPEG header** (`readJpegSize`), so sensor data that merely starts with `FF D8 FF` is never decoded, and only the winner is decoded, scaled to at most `MAX_PREVIEW_DIM` (2048 px) and re-encoded to a JPEG blob so the cache never holds tens of MB of source slice. The EXIF orientation of the RAW is applied to a preview that carries none of its own. The decode runs in a **worker pool** (`createPreviewPool`: up to 3 workers for the photo in view and its neighbours, up to 2 for thumbnails), so the main thread stays free for the viewer. Fallbacks, in order: the same decode on the main thread (`scaledPreviewBlob`) when workers are unavailable, then `extractEmbeddedPreviewSlow` (the 6 largest spans validated with `createImageBitmap`, the widest wins; with no `createImageBitmap` the largest candidate is trusted blindly).
2. By default that embedded preview is the result, however small (`sharp` says whether it is at least `SHARP_PREVIEW_MIN_WIDTH` = 800 px wide). The session decides what to do with a soft one (§4.1.4: decode fully after `FULL_RAW_DELAY_MS`, or when the viewer asks).
3. With `opts.full`, `decodeFull` looks for more pixels: an embedded JPEG wider than 2048 px is re-read at up to 4096 px; otherwise, for files up to 80 MB, libraw decodes the file. The embedded preview is the fallback (and is revoked when the bigger picture wins).
4. Above 80 MB libraw is never used.

**Full decode (`decodeWithLibRaw`):**

- `new LibRaw()`; its worker's `error` event disposes the instance.
- `raw.open(bytes, { useCameraWb:true, userQual:3 /* AHD */, halfSize:true, outputColor:1 /* sRGB */, outputBps:8, noAutoBright:false })` under a 20 s timeout.
- Decode the sensor first (`raw.imageData()`, under timeout), guarded by an **all-white-output check** (`checkIfAllWhite` samples ~2000 points; >95% pure-white = failed decode), then `rgbToDataUrl` (1/3/4-channel aware, quality 0.92).
- When the sensor cannot be decoded, `libRawThumbnail` takes LibRaw's thumbnail (a JPEG becomes a blob URL; an RGB bitmap goes through `rgbToDataUrl`).
- **`finally`**: `raw.dispose()` ends the worker after every decode.

**Robustness guards.**

- LibRaw is NATA's own build (`scripts/engines/libraw`), without `eval` or `new Function`, which the CSP forbids.
- `withTimeout(promise, ms)` rejects any libraw call that doesn't settle within `LIBRAW_TIMEOUT_MS`, so a dead/stuck worker can never hang the UI.
- Files over 80 MB skip the full decode entirely.
- The preview pool marks itself `broken` when a worker cannot start (no `Worker`, or a policy forbids it), and every later job stays on the main thread.

See [§8 sequence diagrams](#8-sequence-diagrams) for the decode flow.

### 4.5 `fileFormats` — the format registry

[`src/core/media/constants/`](../src/core/media/constants) is the single registry of supported formats (`file-formats.constants.ts`, with `raw-formats.constants.ts` and `video-formats.constants.ts`). `PHOTO_FORMATS` maps a format key to `{ extensions, mimeTypes?, label, category, previewable, decoder? }`, with `category ∈ { standard | raw | vector | video | other }` and `decoder ∈ { heic | tiff | jp2 | jxl }`. The helpers in [`file-formats.helpers.ts`](../src/core/media/helpers/file-formats.helpers.ts) (`isSupportedImage`, `isPreviewable`, `getFileFormatInfo`, `needsDecoder`, `needsThumbnail`) are keyed on the lowercased extension.

Coverage: standard raster (JPEG/JPE/JFIF, PNG, GIF, WebP, AVIF, JPEG XL (decoded only where the browser cannot show it), BMP/DIB; TIFF and JPEG 2000 JP2/J2K/J2C are decoded), **RAW** (Canon CR2/CR3/CRW, Nikon NEF/NRW, Sony ARW/ARQ/SRF/SR2, Fuji RAF, Panasonic RW2/RAW, Olympus ORF/ORI, Pentax PEF/PTX, Leica/DNG + RWL, Hasselblad 3FR/FFF, Sigma X3F, Samsung SRW, Phase One IIQ, Leaf MOS, Mamiya MEF, Minolta MRW/MDC, Epson ERF, Kodak DCR/KDC, Sinar STI, GoPro GPR — all `previewable:false`), **vector** SVG, **other** ICO (previewable) and HEIC/HEIF/HIF (decoded), and **video** (MP4/M4V, WebM, OGV, MOV/QT, AVI, WMV, MKV, FLV, MPEG/MPG/MPE/VOB, TS/MTS/M2TS, 3GP/3G2, MXF, 360/INSV/LRV).

#### 4.4.1 HEIC, TIFF, JPEG 2000 and JPEG XL

`image-decoder.ts` runs `image-decode.worker.ts` in at most two workers; each decoder is loaded when first needed: `heic-decoder.ts` (the browser, else `heif-*.ts` and the device's HEVC decoder), `tiff-decoder.ts` (geotiff with `tiff-ccitt.ts`, `tiff-pixels.ts`, `tiff-color.ts`), `jp2-decoder.ts` (engine `jp2`, at the smallest resolution level that is large enough) and `jxl-decoder.ts` (engine `jxl`). Output is a JPEG of 2048 px (4096 px on zoom, 512 px for thumbnails), with an RGB ICC profile copied into it. Files over 1 GB, over 200 megapixels or taking more than 30 s get no preview. What is refused: see [ARCHITECTURE §12.2](ARCHITECTURE.md#122-heic-tiff-jpeg-2000-and-jpeg-xl).

A DNG with JPEG XL data, or a GoPro `.gpr` (VC-5), is expanded to an uncompressed DNG before LibRaw reads it (`dng-expand.ts` in `dng-expand.worker.ts`, engines `jxl` and `vc5`, 30 s, at most 1 GB of raw samples).

#### 4.4.2 Video

The video engine (`engines/video`, FFmpeg, free codecs only) runs in module workers (`video.worker.ts`, `video-worker-handler.ts`). `scripts/engines/codecs.test.ts` (in `test:guards`) fails when it gets a decoder for a paid codec.

- **Facts and thumbnails**: `video-info.ts`, a pool of up to two workers with a 20 s limit, ended after 5 s without work. `video-thumbnail.ts` first lets the browser draw one frame (one video at a time, 10 s), then asks a worker, which uses the engine or the device's decoder.
- **Player**: `video-player.ts` (main thread: canvas, Web Audio, clock) and `video-stream.ts` (worker: packets to pictures with WebCodecs, else the engine; sound through `video-sound.ts` with the engine, mixed to at most stereo, else WebCodecs). `video-webcodecs.ts` asks what the device can decode. Up to 8 pictures and 1.5 s of sound are decoded ahead, pictures are at most 1920 px on the long side, and 30 s of silence from the worker ends playback.
- **UI**: `VideoPlayer.tsx` shows it for containers in `NEEDS_VIDEO_ENGINE`, and for other videos after `<video>` fails or shows no picture.

### 4.6 `statusStore` — transient toasts

[`src/shared/stores/status.store.ts`](../src/shared/stores/status.store.ts) is a small Zustand store of status toasts (`{ id, type: "idle"|"loading"|"success"|"info"|"error", message, icon: "db"|"folder"|"file"|"save" }`). It keeps **at most 3** (`slice(0, 3)`), shows a repeated message once, **auto-expires** `success` activity messages (file and db icons) after **3 s** (`SUCCESS_MS`; other toasts expire in their component, paused on hover; errors stay until dismissed), and exposes `clearStatus()` to drop just the `loading` toasts. `addStatus`/`dismissStatus`/`clearStatus` are exported (`useStatusStore.getState()`) so code outside React can drive toasts: `app/session/notices.ts` turns each engine `Notice` into one.

### 4.7 `safeName` — folder-name validation

[`src/core/folders/helpers/folder-name.helpers.ts`](../src/core/folders/helpers/folder-name.helpers.ts) exports `validateFolderName(raw)` used by the folder-add flow as **defense-in-depth** on top of the File System Access API's own path-segment rejection. It trims, then rejects: empty names, names > 200 chars, `.`/`..`, path separators / Windows-reserved punctuation (`\ / : * ? " < > |`), ASCII control chars (U+0000–U+001F), a trailing dot or space, and reserved device names (`CON`, `PRN`, `AUX`, `NUL`, `COM1-9`, `LPT1-9`). It returns `{ ok: true, name }` or `{ ok: false, code, params? }`, where `code` is an i18n key the UI translates. Sort-folder shortcuts are validated by `validateShortcut` in the neighbouring `shortcut.helpers.ts` (any single key except the reserved ones in `RESERVED_SHORTCUT_KEYS`).

---

## 5. Data model (TypeScript interfaces)

> Files that exist now: the project DB `.nata-sort-db.json` (schema `"2.0"`, legacy read fallbacks `nata-sort-db.json`, `nata-photo-db.json`, `photo-sorter-db.json`); the shared catalog `.creative-suite.json` (+ `.creative-suite.json.bak`, written only via `src/core/catalog/services/catalog.service.ts`); the MCP audit log `.nata-sort-mcp-log.jsonl` (written by `src/core/project/services/audit.service.ts`); recent projects in IndexedDB `nata-recent-projects`. The type listings below show the v2.0 shape; the current types are in `src/core/project/types/project.types.ts` and `src/core/media/types/media.types.ts` (the UI facade type is `src/shared/types/file-system.types.ts`). Differences: `PhotoFile` no longer carries `url` or `moved` (blob URLs are managed by the app, a cut file's place is tracked in `movedPaths`) and `handle` is a `FileHandlePort`; `SortFolder.dirHandle` is a `FolderPort`.

The domain types live in [`src/core/project/types/project.types.ts`](../src/core/project/types/project.types.ts) and [`src/core/media/types/media.types.ts`](../src/core/media/types/media.types.ts) (plus `FileFormatConfig` in `file-formats.helpers.ts`). The critical design decision is the split between **live, non-serializable objects** (handles, `File`, blob URLs) and the **serializable subset** persisted to the DB.

```ts
// src/core/media/helpers/file-formats.helpers.ts
export interface FileFormatConfig {
  extensions: string[];
  mimeTypes?: string[];
  label: string;
  category: "standard" | "raw" | "vector" | "video" | "other";
  previewable: boolean;
}

// src/core/media/types/media.types.ts, src/core/project/types/project.types.ts (v2.0 shape; see the note above)
export interface PhotoMetadata {
  cameraMake?: string;
  cameraModel?: string;
  lens?: string;
  iso?: number;
  shutterSpeed?: string;
  aperture?: string;
  focalLength?: string;
  dateTaken?: string;
  fileSize: number;
  megapixels: number;
  duration?: number;      // video, seconds
  fps?: number;           // video
  videoCodec?: string;    // video
  audioCodec?: string;    // video
  bitrate?: number;       // video, bits/sec
  isVideo: boolean;
  dimensions: { width: number; height: number };
}

export interface PhotoFile {
  id: number;
  key: string;                  // stable identifier = the file name; the persisted mapping key
  name: string;
  handle: FileSystemFileHandle; // live, non-serializable
  file: File;                   // live, non-serializable
  url: string | null;           // blob URL for previewable files, else null
  size: number;
  format: FileFormatConfig;
  metadata: PhotoMetadata;      // may be a lightweight placeholder until lazily extracted
  moved?: boolean;              // true once a "cut" has moved this file out of root
}

export interface SortFolder {
  id: string;                   // crypto.randomUUID()
  name: string;
  shortcut: string | null;      // "1".."9" | null
  color: string;                // v2.0 listing: a tailwind class, e.g. "bg-red-500"; now bg-folder-N or "#rrggbb"
  createdAt: number;
  dirHandle: FileSystemDirectoryHandle | null; // live, non-serializable
}

export interface SortedMapping { [photoKey: string]: string; } // fileName -> folderId

export type MoveMode = "cut" | "copy";
export type NavigationDirection = "next" | "prev";

// Fully serializable — holds NO handles/File objects, survives JSON.stringify.
export interface SortOperation {
  photoName: string;
  folderId: string;
  folderName: string;
  mode: MoveMode;
  success: boolean;
  error?: string;
  timestamp: number;
}

export interface ProjectState {
  version: string;
  folders: Array<{ id: string; name: string; shortcut: string | null; color: string; createdAt: number; }>;
  sortedPhotos: SortedMapping;
  moveMode: MoveMode;
  currentIndex: number;
  timestamp: number;
}
```

`CompleteProjectState` ([`project-db.store.ts`](../src/core/db/stores/project-db.store.ts)) extends `ProjectState` with `operations: SortOperation[]`, an optional `metadataCache: Record<string, PhotoMetadata>`, an optional `collectionSnapshots` (what NATA last wrote for each folder's collection in the shared catalog), and a `stats` block (`totalPhotos`, `sortedCount`, `successOperations`, `failedOperations`).

**Folder colors** (`FOLDER_COLORS` in `project.constants.ts`, cycled for new folders): `bg-folder-1` … `bg-folder-7`, tokens `--folder-N`. `FolderColor` is a preset, a custom canonical `#rrggbb` (lowercase, six digits; `HexColor` in `src/core/project/helpers/color.helpers.ts`, chosen in the colour picker), or `bg-folder-8`, the legacy neutral: still read and shown, the fallback for an unknown value, no longer offered. Projects saved by earlier versions hold Tailwind palette classes (`bg-red-500`, …); `normalizeFolderColor` maps each to a current class on load and makes a hex canonical. A preset is painted by its class; a hex only by inline style after `isHexColor` (`folderPaint` in `src/shared/lib/paint.ts`). In the shared catalog a label is `colorLabel`: a preset or a canonical hex, and the catalog is `schemaVersion` 2 (`CATALOG_SCHEMA_VERSION`; a v1 file is read and rewritten as v2, a higher version is `readonly`). Shortcuts are no longer fixed to `1`–`9`: a folder may take any key not in `RESERVED_SHORTCUT_KEYS`.

---

## 6. `.nata-sort-db.json` schema

A single JSON file written **inside the opened folder**. It is the durable session state; handles and blob URLs are never persisted (they are re-acquired on load by name).

### 6.1 Field spec

| Field | Type | Constraints (post-sanitize) | Notes |
|---|---|---|---|
| `version` | `string` | must equal `"2.0"` | Any other value → reset. |
| `folders` | `Array<{id,name,shortcut,color,createdAt}>` | each needs `string id` + a plausible `string name`; ≤ **1000** | **No `dirHandle`** — re-acquired by name on load. |
| `sortedPhotos` | `Record<fileName, folderId>` | string values only; ≤ **100 000** entries; null-prototype | Keyed by **file name**, not index. |
| `moveMode` | `"cut" \| "copy"` | coerced to `"copy"` unless exactly `"cut"` | Default `"copy"`. |
| `currentIndex` | `number` | finite, `>= 0`, floored; else `0` | Clamped again on restore to `photos.length-1`. |
| `operations` | `SortOperation[]` | last **50** kept | Recent operation log. |
| `metadataCache` | `Record<fileName, PhotoMetadata>` | object values only; ≤ **100 000**; null-prototype | Makes reopening a folder instant. |
| `collectionSnapshots` | `Record<folderId, { name, fileIds[] }>` | optional; null-prototype; ≤ 1000 entries, ≤ 100 000 ids each | What NATA last wrote to the shared catalog's collections. |
| `stats` | `{ totalPhotos, sortedCount, successOperations, failedOperations }` | derived | Recomputed on each op write. |
| `timestamp` | `number` | `Date.now()` at write | Last-write marker. |

### 6.2 Realistic example

```json
{
  "version": "2.0",
  "folders": [
    { "id": "b1f0c8e2-3a4d-4e6f-9a2b-1c2d3e4f5a6b", "name": "Keep",   "shortcut": "1", "color": "bg-red-500",   "createdAt": 1752460800000 },
    { "id": "c2a1d9f3-4b5e-4f70-8b3c-2d3e4f5a6b7c", "name": "Reject", "shortcut": "2", "color": "bg-blue-500",  "createdAt": 1752460815000 },
    { "id": "d3b2e0a4-5c6f-4081-9c4d-3e4f5a6b7c8d", "name": "Maybe",  "shortcut": "3", "color": "bg-green-500", "createdAt": 1752460830000 }
  ],
  "sortedPhotos": {
    "IMG_0001.CR3": "b1f0c8e2-3a4d-4e6f-9a2b-1c2d3e4f5a6b",
    "IMG_0002.JPG": "c2a1d9f3-4b5e-4f70-8b3c-2d3e4f5a6b7c",
    "VID_0003.MOV": "d3b2e0a4-5c6f-4081-9c4d-3e4f5a6b7c8d"
  },
  "moveMode": "copy",
  "currentIndex": 3,
  "operations": [
    { "photoName": "IMG_0001.CR3", "folderId": "b1f0c8e2-3a4d-4e6f-9a2b-1c2d3e4f5a6b", "folderName": "Keep",   "mode": "copy", "success": true,  "timestamp": 1752460901000 },
    { "photoName": "IMG_0002.JPG", "folderId": "c2a1d9f3-4b5e-4f70-8b3c-2d3e4f5a6b7c", "folderName": "Reject", "mode": "copy", "success": true,  "timestamp": 1752460912000 },
    { "photoName": "VID_0003.MOV", "folderId": "d3b2e0a4-5c6f-4081-9c4d-3e4f5a6b7c8d", "folderName": "Maybe",  "mode": "copy", "success": false, "error": "The requested file could not be read", "timestamp": 1752460923000 }
  ],
  "metadataCache": {
    "IMG_0001.CR3": {
      "cameraMake": "Canon", "cameraModel": "Canon EOS R6", "lens": "RF24-70mm F2.8 L IS USM",
      "iso": 400, "shutterSpeed": "1/250", "aperture": "f/2.8", "focalLength": "50 mm",
      "dateTaken": "2026:07:13 18:22:05", "fileSize": 28451092, "megapixels": 20.1,
      "isVideo": false, "dimensions": { "width": 5472, "height": 3648 }
    },
    "VID_0003.MOV": {
      "cameraMake": "Apple", "cameraModel": "iPhone 15 Pro",
      "dateTaken": "UTC 2026-07-13 09:15:44", "fileSize": 104857600, "megapixels": 8.3,
      "duration": 42.5, "fps": 30, "videoCodec": "HEVC", "audioCodec": "AAC",
      "bitrate": 19500000, "isVideo": true, "dimensions": { "width": 3840, "height": 2160 }
    }
  },
  "stats": { "totalPhotos": 128, "sortedCount": 3, "successOperations": 2, "failedOperations": 1 },
  "timestamp": 1752460923000
}
```

### 6.3 Version & reset policy

- **Current schema: `"2.0"`.** `sortedPhotos` is keyed by **file name** (not array index), and `SortOperation` is a slim, handle-free record.
- On load, a **missing** file is normal (no warning) and yields a fresh DB. A **corrupt**, **shape-invalid**, or **older-version** file is **reset**: the unreadable file is first copied aside (`.nata-sort-db.unreadable-<timestamp>.json`), then the app writes a new empty DB and shows a visible warning toast (`toast.dbCorrupt` / `toast.dbInvalid` / `toast.dbIncompatible`, in the UI language; Indonesian: "Database rusak, dibuat ulang" and so on). A database from a **newer major version** is left untouched and not written this session. Older `1.0` databases are intentionally not migrated.
- There is **no in-place migration**. Bumping `DB_VERSION` is a hard reset by design — the DB is a cache of a reproducible sorting session, not a system of record.

---

## 7. Control-flow: opening a folder (`openProject`) in detail

> (since the headless engine: the flow below is `openProject` in `src/core/session/services/project-open.service.ts` (the scan and the ordering are `project-scan.service.ts`), reached through `actions.openFolder(folder | Promise<folder>)`; the facade's `loadDirectory` is `openFolder(pickDirectory())`, and the picker lives in `src/app/platform/folder-picker.ts`. Current code also saves the project to the recent list, reconciles the shared catalog and syncs folder collections after the steps below.)

`openProject` is the entry point that turns a picked folder into a live session:

1. Show a loading notice. The adapter's `pickDirectory` checks that `showDirectoryPicker` exists (else a clear error for Firefox/Safari) and calls `window.showDirectoryPicker()`; a folder dropped on the start screen or reopened from the recent list takes the same path.
2. Await the `FolderPort` the caller passes in.
3. **Reset prior session** (`dropPreviousSession`): `revokeAllUrls()`, clear the RAW/metadata queues and the failed-decode set, empty the undo stack and the selection, drop the catalog and collection state, hold-off flags and the external-change banner, set `rt.rootHandle`, clear operations/error.
4. `initProjectDatabase(dir)` → load or create the DB; seed `rt.metadataCache` from `metadataCache`.
5. **Scan top level** via `for await (const entry of dir.values())`; for each supported image/video build a `PhotoFile` (preview URLs are created later, by the app), reusing cached metadata or a lightweight placeholder. A file that cannot be read (locked, removed mid-scan) is skipped and counted, never aborting the open (`toast.filesUnreadable`).
6. **Extract capture dates concurrently** with a **pool of up to 8 workers** (`METADATA_CONCURRENCY`) over a shared cursor; only files without cached metadata are read (header-only). Progress toasts fire every 8 files.
7. **Sort** (`orderByCaptureDate`) by `parseCaptureDate(dateTaken) ?? file.lastModified`, oldest first, tie-broken by `key.localeCompare`.
8. Build `metadataByKey`, set the photos, and **persist the freshly-extracted cache** so the next open of this folder is instant.
9. **Restore DB state**: re-acquire each folder's `dirHandle` by name (skip + warn if missing), drop `sortedPhotos` entries pointing at vanished folders, restore `moveMode`, clamp `currentIndex`, restore `operations`. A folder that still holds `P` or `X` as its shortcut loses it (those keys belong to the catalog).
10. Clear loading; success notice (or the `toast.noSupportedPhotos` error when nothing was found).

Errors other than `AbortError` (user cancelled the picker) set `error` and a failure notice; a `clear` notice (dropping the loading toasts) runs in `finally`.

---

## 8. Sequence diagrams

> (since the headless engine: the diagrams show the v2.0 shape. Read `Hook` as the `Session` from `createSession()` (`src/core/session/services/session.service.ts`) and `loadDirectory` as `openFolder`; the current code adds batch undo entries `{items, anchorIndex}`, catalog sync and the grid view.)

### 8.1 Open folder

```mermaid
sequenceDiagram
  actor User
  participant App
  participant Hook as Session (createSession)
  participant OS as showDirectoryPicker
  participant DB as dbService
  participant EXIF as exifService

  User->>App: click "Open folder"
  App->>Hook: loadDirectory()
  Hook->>OS: showDirectoryPicker()
  OS-->>Hook: rootDirHandle
  Hook->>Hook: revokeAllUrls(); reset queues + undo stack
  Hook->>DB: initProjectDatabase(root)
  DB-->>Hook: CompleteProjectState (or fresh)
  loop each top-level entry
    Hook->>Hook: isSupportedImage? build PhotoFile (preview URLs come later, from the app)
  end
  par up to 8 workers
    Hook->>EXIF: extractMetadata(file)  %% only if not cached
    EXIF-->>Hook: PhotoMetadata
  end
  Hook->>Hook: sort by capture date, else lastModified
  Hook->>DB: updateDatabaseMetadata(root, cache)
  Hook->>Hook: restore folders (re-acquire handles), mappings, mode, index
  Hook-->>App: photos, folders, sortedPhotos ready
```

### 8.2 Assign (cut / move)

```mermaid
sequenceDiagram
  actor User
  participant Hook as Session (createSession)
  participant FS as FileSystem handles
  participant DB as dbService

  User->>Hook: press "2" (assignPhotoToFolder(idx, folderId))
  Hook->>FS: getUniqueFileName(target, name)  %% collision-safe
  FS-->>Hook: createdName (maybe name_1)
  Hook->>FS: moveFileHandle(handle -> target/createdName)
  Note over FS: native handle.move() if available,<br/>else copy-then-delete
  Hook->>FS: target.getFileHandle(createdName)  %% re-acquire, never stale
  Hook->>Hook: setPhotos(handle=updated, moved=true)
  Hook->>Hook: sortedPhotos[key]=folderId; push UndoEntry(createdName); index++
  Hook->>DB: updateDatabaseAfterOperation({sorted, index, op, stats})
  DB-->>Hook: (enqueued, serialized write)
  Hook-->>User: success toast
```

### 8.3 Undo (cut)

```mermaid
sequenceDiagram
  actor User
  participant Hook as Session (createSession)
  participant FS as FileSystem handles
  participant DB as dbService

  User->>Hook: Ctrl/Cmd+Z (undoLastOperation)
  Hook->>Hook: entry = undoStack.top  (mode === "cut")
  Hook->>FS: target.getFileHandle(entry.createdName)
  Hook->>FS: moveFileHandle(back to root as entry.photoName)
  Hook->>FS: root.getFileHandle(entry.photoName)  %% restored handle
  Hook->>Hook: setPhotos(handle=restored, moved=false)
  Hook->>Hook: delete sortedPhotos[key]; pop undoStack; currentIndex=entry.photoIndex
  Hook->>DB: updateDatabaseAfterOperation({sorted, index, stats})  %% no op logged
  Hook-->>User: "Dibatalkan: <name>"
```

For **copy** undo the file was duplicated, so undo simply `target.removeEntry(entry.createdName)` and drops the mapping.

### 8.4 RAW decode

```mermaid
sequenceDiagram
  participant Hook as Session (watcher)
  participant RD as rawDecoder
  participant BM as createImageBitmap (preview worker)
  participant LR as LibRaw engine worker

  Hook->>RD: decodeRawImage(file)  %% current photo is category "raw"
  RD->>RD: scan bytes for SOI (FF D8 FF), candidates (cap 40MB), rank by JPEG header size
  RD->>BM: decode the winner scaled to <=2048px, in a preview worker (main-thread fallback)
  BM-->>RD: preview blob + original width
  RD-->>Hook: { url, sharp: width >= 800 }  %% default: embedded only
  opt soft preview stays in view 250 ms, or the viewer zooms (full: true)
    Hook->>RD: decodeRawImage(file, { full: true })
    alt file <= 80MB
      RD->>LR: patch worker; open(halfSize, AHD, sRGB) [20s timeout]
      RD->>LR: thumbnailData() -> else metadata()+imageData()
      LR-->>RD: pixels (all-white check)
      RD->>LR: worker.terminate()  %% always, in finally
      RD-->>Hook: decoded URL, else the embedded preview
    else
      RD-->>Hook: embedded preview (or null)
    end
  end
```

---

## 9. Concurrency model

NATA has several independent asynchronous flows; each has an explicit guard against races.

| Flow | Hazard | Guard |
|---|---|---|
| **DB writes** | Two read-modify-writes of `.nata-sort-db.json` interleave (holding a shortcut key; metadata persist overlapping an assign) and drop updates. | Single `writeChain` promise; every mutator wraps its body in `enqueue()` so writes run **strictly one at a time**, and the chain survives rejections. The MCP audit log has its own chain in `core/project/services/audit.service.ts`; the shared catalog is only written through `catalog.service.ts`. |
| **RAW decode** | The same file is decoded repeatedly as the watcher re-fires; a failed decode retries forever; a neighbour blocks the photo in view. | `rt.rawDecodeQueue` / `rt.rawInFlight` (in-flight dedup), `rt.rawPreviewKeys` / `rt.rawEmbeddedDone` (already-done skip), `rt.failedRawDecodes` (no automatic retry; `retryRawDecode` is the user's explicit retry); the photo in view has its own lane and neighbours start one at a time only after it; `navEpoch` makes work for a photo the user left stale. |
| **Metadata extraction** | Neighbor prefetch double-extracts the same file. | `rt.metaQueue` in-flight set + `metadataByKey` check; a `cancelled` flag and the `navEpoch` check drop stale results. |
| **Capture-date scan** | Reading hundreds of headers serially is slow; unbounded parallelism thrashes memory. | Fixed pool of **≤ 8** workers over a shared cursor. |
| **Metadata persistence** | Every navigation would write the DB. | `lodash.debounce(1500ms)`, flushed on unmount. |
| **libraw worker** | A worker that fails to start or crashes; workers accumulate. | `dispose()` on its `error` event, `withTimeout(20s)`, `dispose()` in `finally`. |
| **Preview workers** | Many embedded-preview decodes at once exhaust the machine; a worker that cannot start breaks decoding. | `createWorkerPool` with 3 workers for RAW previews, 2 for RAW thumbnails and 2 for image decodes (callers wait for a free worker). For RAW, a failed worker marks the pool broken and the work moves to the main thread; an image worker that fails or times out is replaced. |
| **Blob URLs** | Leak across reloads/unmount. | `revokeAllUrls()` (the session emits `photoUrlsCleared`/`photoUrlDropped`/`urlRevoked`, the app revokes) on `dispose()`, on close and at the top of `openProject`; `recreatePreviewUrl` drops before recreating. |

The design principle throughout: **serialize the one shared mutable resource** (the DB file) and **dedup/bound everything else** with small queues and worker pools. Handles are re-acquired by name after any move so a stale handle is never used.

---

## 10. Performance & limits

| Constant | Value | Where | Rationale |
|---|---|---|---|
| EXIF header slice | **2 MB** (`MAX_HEADER_BYTES`) | `metadata.service` | EXIF lives in the header; never pull a huge RAW/TIFF fully into memory. |
| Max full RAW decode | **80 MB** (`MAX_FULL_DECODE_BYTES`) | `rawDecoder` | Above this, skip the expensive sensor decode; rely on the embedded preview. |
| Full-decode delay | **250 ms** (`FULL_RAW_DELAY_MS`) | `session/constants` | A photo must stay in view this long with a soft preview before the full decode starts. |
| RAW previews kept | **12** each side (`RAW_KEPT_AROUND`) | `session/constants` | Previews further than this from the photo in view are revoked. |
| RAW thumbnail decodes | **3** at a time (`RAW_THUMB_CONCURRENCY`), longest side **512 px** (`RAW_THUMB_DIM`) | `session`, `rawDecoder` | Background thumbnails stay cheap. |
| Preview worker pools | **3** (previews) / **2** (thumbnails) | `rawDecoder` | Keeps decoding off the main thread without flooding it. |
| Navigation look-ahead | **3** photos (`AHEAD`) | `session/constants` | How many photos are prepared in the direction of travel. |
| RAW candidate cap | **40 MB** (`MAX_CANDIDATE_BYTES`) | `rawDecoder` | A real embedded preview is never larger; longer spans mean the scan hit sensor data. |
| Preview longest side | **2048 px** (`MAX_PREVIEW_DIM`) | `rawDecoder` | Re-encode decoded bitmaps small so the cache stays lean. |
| Sharp-preview threshold | **800 px** (`SHARP_PREVIEW_MIN_WIDTH`) | `rawDecoder` | Below this a preview is soft: it is shown, and the session may decode the photo fully (§4.1.4). |
| libraw timeout | **20 000 ms** (`LIBRAW_TIMEOUT_MS`) | `rawDecoder` | A stuck worker can never hang the UI. |
| Capture-date workers | **8** (`METADATA_CONCURRENCY`) | `project-scan.service` | Bounded parallelism for header reads. |
| Operation log cap | **50** (`MAX_OPERATIONS`) | `dbService` | Keeps the DB small; recent history only. |
| Undo stack cap | **20** (`MAX_UNDO`) | `project.constants`, used by the assign/undo services | `slice(-(MAX_UNDO - 1))` + new entry. |
| Sorted-map cap | **100 000** (`MAX_SORTED_ENTRIES`) | `dbService` | Unbounded-memory guard on load. |
| Metadata-cache cap | **100 000** (`MAX_METADATA_ENTRIES`) | `dbService` | Same. |
| Folder cap | **1 000** (`MAX_FOLDERS`) | `dbService` | Same. |
| Metadata persist debounce | **1500 ms** (`METADATA_PERSIST_DEBOUNCE_MS`) | `metadata.service` | Coalesce DB writes during navigation. |
| Status toasts kept | **3**; success activity messages auto-expire after **3 s** (errors stay until dismissed) | `statusStore` | Non-intrusive UI. |
| Precache file-size limit | **10 MB** | `vite.config.ts` (Workbox) | Covers the largest engine (video, 3.3 MB). |

---

## 11. Deployment & runtime design

> The app deploys as a **single container** via `docker compose`. An unprivileged nginx serves the static build, and its whole config is embedded in the `Dockerfile` (the earlier Node/Express server and the `server/` folder were removed).

### 11.1 Multi-stage `Dockerfile`

| Stage | Base image | What it does |
|---|---|---|
| **1. build** | `oven/bun:1.5.0-alpine` | copy `package.json` + `bun.lock`, `bun install --frozen-lockfile` (with a cache mount), `bun run --bun build` → `/app/dist` (the SPA plus the MCP package `dist/mcp`). No Node in the file. Of `design-system/`, only `lib/` is in the build context (`.dockerignore`). |
| **2. runtime** | `nginxinc/nginx-unprivileged:alpine` | Writes `/etc/nginx/conf.d/default.conf` from a heredoc, copies `dist` to `/usr/share/nginx/html`; runs non-root; `EXPOSE 8080`; `HEALTHCHECK` runs `wget -q --spider http://127.0.0.1:8080/healthz`. |

The frontend toolchain and dependencies never reach the runtime image — only the compiled static output ships.

### 11.2 The nginx config (embedded in the `Dockerfile`)

Behavior:

- `server_tokens off`; gzip (no brotli in stock nginx) for CSS/JS/JSON/manifest/WASM/SVG/text.
- **Headers** (all `add_header ... always`, declared once at server level — a `location` that re-declares `add_header` would drop them): strict CSP, **cross-origin isolation** (COOP `same-origin` + COEP `require-corp` + CORP `same-origin`) so the WASM workers can use `SharedArrayBuffer`, **HSTS** (2 years, `includeSubDomains`, `preload`; always sent, honoured by browsers over HTTPS), `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, and a restrictive **Permissions-Policy** (denies accelerometer, autoplay, browsing-topics, camera, display-capture, encrypted-media, geolocation, gyroscope, interest-cohort, magnetometer, microphone, midi, payment, publickey-credentials-get, screen-wake-lock, serial, sync-xhr, usb, xr-spatial-tracking; allows only `self` fullscreen + picture-in-picture).
- **GET/HEAD only** — any other verb gets `405`.
- `= /mcp` → the MCP server package (`dist/mcp`, an npm tarball served as a file named `mcp`), `expires -1` (so `Cache-Control: no-cache` without a per-location `add_header`).
- `= /healthz` → `200 ok` (liveness/readiness probe).
- Static serving with correct MIME (`.wasm` → `application/wasm` from `mime.types`; `.webmanifest` → `application/manifest+json` via an explicit `location`), `/.well-known/security.txt` served as a normal file, **immutable caching** for content-hashed `/assets/*` (`max-age=31536000, immutable`) and **`no-cache`** for everything else (HTML / service worker / manifest / icons) so PWA updates ship immediately. `Cache-Control` comes from a `$cache_control` map and is added **without `always`**, so a 404 never inherits `immutable`.
- **SPA fallback**: `try_files $uri /index.html` for navigation paths (the client normalizes the URL back to `/`); anything that **looks like an asset** (under `/assets/` or with a file extension) uses `try_files $uri =404` and returns a real **404**, so the browser never parses `index.html` as JS/CSS/WASM.

### 11.3 Response headers (verified live)

| Header | Value |
|---|---|
| `Content-Security-Policy` | `default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; img-src 'self' blob: data:; media-src 'self' blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' blob: data: ws://127.0.0.1:41174 ws://localhost:41174; manifest-src 'self'; upgrade-insecure-requests` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Embedder-Policy` | `require-corp` |
| `Cross-Origin-Resource-Policy` | `same-origin` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` |
| `Referrer-Policy` | `no-referrer` |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `X-Permitted-Cross-Domain-Policies` | `none` |
| `X-DNS-Prefetch-Control` | `off` |
| `X-Download-Options` | `noopen` |
| `Origin-Agent-Cluster` | `?1` |
| `X-XSS-Protection` | `0` (legacy auditor disabled) |
| `Permissions-Policy` | denies all powerful features; allows only `fullscreen=(self)`, `picture-in-picture=(self)` |

The CSP has **no `'unsafe-inline'`/`'unsafe-eval'` for scripts** — only `'wasm-unsafe-eval'` for WASM compilation. `connect-src` has no remote host: the two loopback `ws://` entries are the opt-in AI-agent (MCP) bridge on this computer, off until the user turns it on in Settings. `style-src 'unsafe-inline'` is an accepted, documented requirement of Tailwind/runtime-injected styles. Full rationale and threat model: [SECURITY.md](SECURITY.md).

### 11.4 `docker-compose.yml` hardening

```yaml
read_only: true                    # immutable root filesystem
tmpfs: [ "/tmp:size=16m,mode=1777" ]  # the only writable path
security_opt: [ "no-new-privileges:true" ]
cap_drop: [ ALL ]
deploy.resources.limits: { cpus: "1.0", memory: 128M }   # reservation: 32M
healthcheck: wget --spider /healthz   # 30s interval, 5s timeout, 3 retries, 10s start
logging: json-file (max-size 10m, max-file 3)
restart: unless-stopped
ports: [ "8080:8080" ]
```

For public HTTPS, terminate TLS at the platform edge (Cloudflare, a load balancer, or an existing Caddy/Traefik) and forward to the container.

The same file also defines three **development-only** services under the Compose profile `development` (a plain `docker compose up` never starts them): `sonarqube` (pinned community image, embedded database), `sonar-scanner` (runs as the host user, mounts the repository) and `sonarqube-mcp` (MCP access to the findings for the developer's own AI client; the documented client setup makes it read-only). Their host ports are bound to loopback only: `127.0.0.1:${SONARQUBE_PORT:-9000}` and `127.0.0.1:${SONARQUBE_MCP_PORT:-8081}`. The scan token comes from the git-ignored `sonarqube/.env` and the root `.env`, never from the repository. See [`sonarqube/README.md`](../sonarqube/README.md).

---

## 12. Configuration & environment variables

The runtime container reads **no environment variables**: nginx listens on `8080` and serves `/usr/share/nginx/html`; everything else is in the `Dockerfile`.

Frontend build-time configuration lives in [`vite.config.ts`](../vite.config.ts): the `@` → `src` alias, `optimizeDeps.include: ["geotiff"]`, dev-server COOP/COEP headers (to match production isolation), chunk groups for react, router and i18n, the PWA manifest + Workbox options, `/theme-init.js` compiled as a classic script (no inline script under the CSP), the LICENSE/NOTICE files copied into `dist`, the engines' license texts added to `THIRD-PARTY-LICENSES.md`, and `mcpDevRoute`, which serves `/mcp` in dev as in production. Test configuration lives in [`bunfig.toml`](../bunfig.toml) (§14); `bun` runs every script (`[run] bun = true`).

---

## 13. Build pipeline

```mermaid
flowchart LR
  src["src/"] --> tsc["bun check (type-check / project refs)"]
  tsc --> vite["vite build (rolldown)"]
  vite --> pwa["vite-plugin-pwa: sw.js + manifest + precache"]
  pwa --> mcp["scripts/build-mcp.ts: dist/mcp"]
  mcp --> dist["/app/dist"]
  dist --> img["Docker runtime → ./public"]
```

- `bun run build` = `bun check --no-script -b && vite build && bun scripts/build-mcp.ts` (the last step packages the MCP server served at `<origin>/mcp`: one bundled `server.mjs` plus the shared launcher, with `ws` as the package's only runtime dependency and `engines.node >= 24`, packed with `bun pm pack` into the file `dist/mcp`). Type errors fail the build.
- **PWA**: `registerType: "prompt"` with `injectRegister: false` — `src/shared/stores/pwa.store.ts` registers `/sw.js` with the native `navigator.serviceWorker` API after page load (no inline `<script>`, no `workbox-window`). A new SW waits (no `skipWaiting`/`clientsClaim`) until the user presses **Reload** in `UpdateBanner`. Workbox precaches `**/*.{js,css,html,wasm,svg,png,ico,woff2}` (not `screenshots/**` or `mcp`) with `maximumFileSizeToCacheInBytes: 10 MB` (to cover the engines, about 8.6 MB precached in total, downloaded in the background after the first load), `cleanupOutdatedCaches`, and `navigateFallback: /index.html` (denied for `/assets/*`, `/mcp` and file-like paths).
- **Manifest**: standalone display, theme/background `#1C1C1C`, 192 & 512 + maskable icons, four screenshots (two wide, two narrow), `launch_handler: navigate-existing`, English name `"NATA — Local Photo & Video Sorter"`, `lang: "en"`.
- **Entry** (`src/app/main.tsx`): `registerPwa()`, `installApp()` (gives the engine its ports, notice handler, locale and app version via `configureCore`), then `StrictMode → App` (`AppProviders` wraps `GlobalErrorBoundary → ThemeProvider (defaultTheme dark, storageKey "nata-sort-theme") → TooltipProvider`).

---

## 14. Testing & verification strategy

NATA is a browser app whose core capability (`showDirectoryPicker`) requires a real Chromium user gesture. Automated tests cover the logic, the UI shell and the engine without a browser; the real folder-picker flows are still checked manually. Everything runs on **bun** (no Vitest, jsdom or Prettier).

**Layout (the test pyramid, enforced).** Tests sit next to the code they cover, in `<slice>/tests/{unit-test,integration-test,e2e-test,fixtures,mocks}`: `src/app`, `src/core` (and each engine folder under it), `src/features/*`, `src/shared`. `check:structure` fails a test anywhere else (`testProblems` in `scripts/structure-rules.ts`): a unit test sits in `unit-test/<kind>/` named for what it tests (`helpers`, `services`, `stores`, `hooks`, `components`, `pages`, …), Playwright `*.spec.ts` files live only in `e2e-test/` of a feature module (and nothing else may), `fixtures/` and `mocks/` hold only non-test files, and any other non-test file under `tests/` is refused (shared e2e helpers live in `src/test/`). The MCP server's tests are in `mcp/tests`; `scripts/*.test.ts` guard the repository scripts (`check-coverage`, `check-structure`, and `source-scan`, the import/barrel scanner both checks share). Unit and integration tests are `*.test.ts(x)`; the Playwright specs are `*.spec.ts` in `e2e-test` folders and are excluded from `bun test` by `pathIgnorePatterns` in `bunfig.toml` (together with `design-system/**`). Shared helpers are in `src/test/` (the DOM installer, `node-env`, global stubs, `catalog-fake-fs` (an in-memory `FolderPort`), an IndexedDB fake, module-mock helpers, `wait.ts` (`waitUntil`, which replaced fixed sleeps) and `e2e-helpers.ts` for the Playwright specs).

**Setup (`bunfig.toml`).** `bun test` preloads, in order: `src/test/vite-syntax.ts` (rewrites eager `import.meta.glob`, `?url` and the `import.meta.env` flags that only Vite understands), `src/test/dom-setup.ts` (installs **happy-dom** as the browser through `@happy-dom/global-registrator`) and `src/test/setup.ts` (the real English catalogue, `installApp()` so the engine has its ports, `Worker` and `matchMedia` set to `undefined` so RAW decoding stays on the main thread and the phone layout is the default, and per-test cleanup, mock restore and global unstubbing). `@testing-library/jest-dom` matchers are added by the DOM installer after the DOM exists. A test that must run without a browser imports `@/test/node-env` as its first import, which removes the DOM again.

**`--parallel` is required.** `bun test --parallel` implies `--isolate`: each test file gets a fresh module graph, so a test that mocks a module or imports `@/test/node-env` cannot leak into the others. The `test`, `test:unit`, `test:integration`, `test:mcp` and `test:coverage` scripts pass it; do not run bare `bun test` on the app tests (`test:watch` and `test:guards` do not pass it, and `test:watch` is a convenience for one file at a time).

**Headless-core test style.** The engine is tested with no DOM and no React: a test imports `@/test/node-env` first, calls `configureCore({ notify, ... })` (and `resetCore()` after), builds a session with `createSession()` and drives it through a fake `FolderPort` (`makeDir()` / `asHandle()` from `@/test/catalog-fake-fs`: plain maps of files and subfolders a test seeds and inspects), then asserts on `session.getState()` and on the notice codes it collected. `src/core/tests/integration-test/headless.test.ts` loads every door in `src/core` in plain Node, and `tsconfig.core.json` (no DOM lib) makes the engine fail to compile if it names `document`, `window` or any other browser global.

**Automated tests**

- `bun run test` (`bun test --parallel --timeout=15000 src mcp`) — all unit, integration and MCP tests (`test:unit`, `test:integration`, `test:mcp` run one group; `test:watch` watches). The last full run passed 1,766 tests; that count changes with every commit, so treat it as a snapshot, not a contract.
- **Coverage gate.** `bun run test:coverage` writes `coverage/lcov.info`; `bun run check:coverage` (`scripts/check-coverage.ts`) fails when the line coverage of an area (`core`, `hooks`, `stores`, `ui`, `shared-lib`, `feature-logic`, `app`, `mcp`; the first matching pattern wins) drops below `scripts/coverage-baseline.json` (100 for every area, so every counted line is covered; the last full run was at 100% in all 8). Entry point `src/app/main.tsx`, tests and their helpers, `*.d.ts`, `index.ts` barrels and type-only modules (`*.type(s).ts`) are left out of the count, and a file no test loads is still counted with an estimate of its executable lines. `bun run test:guards` (`bun test ./scripts/check-coverage.test.ts ./scripts/check-structure.test.ts ./scripts/source-scan.test.ts`) tests those scripts themselves and is part of `bun run check`.
- `bun run test:e2e` (Playwright `~1.65.1`, config `playwright.config.ts`) — 20 spec files (about 90 tests in the last full run), `src/**/tests/e2e-test/*.spec.ts`: in `src/app` `navigation`, `pwa` and `ios.webkit`; in the feature modules, next to the code they cover: `catalog` (`catalog`, `catalog-follow`, `filter`), `editor` (`large-folder`, `motion`, `sorting-flow`, `ux-feedback`), `folders` (`custom-color`, `folder-collections`, `folder-color`, `folder-safety`), `mcp-bridge` (`mcp`), `project` (`close-motion`, `project-url`), `viewer` (`viewer-context`) and `welcome` (`recent-projects`, `welcome`). It builds the app and serves it with `vite preview` on port 4175 (`E2E_PORT` overrides). Chromium runs everything; WebKit (iPhone 14) runs only `*.webkit.spec.ts` (needs `playwright install webkit`). Specs poll for the state they expect (`expect.poll`, auto-waiting locators) instead of fixed `waitForTimeout` sleeps (none remain in the specs). `bun run test:all` runs the bun tests, then Playwright. When `CI` is set, Playwright retries once and forbids `test.only`.
- `bun run check` — `lint`, `typecheck`, `check:architecture`, `check:structure`, `check:contrast`, `check:tokens`, `test:guards`, in that order. `check:architecture` (`scripts/check-architecture.ts`) enforces the layer rules and the core doors and reports runtime import cycles; `check:structure` (`scripts/check-structure.ts`) enforces the folder and file layout, barrels, size limits and the test pyramid described under Layout, for `src/core` and every module under `src/features` (no module is exempt any more); `check:contrast` and `check:tokens` guard the design tokens (`scripts/check-contrast.ts`, `scripts/check-tokens.ts`).
- `bun fmt` formats and `bun run format:check` verifies (options in `bunfig.toml`; Markdown and `design-system/` are left alone).

**Static / build gates**

- `bun run build` (`bun check --no-script -b && vite build && bun scripts/build-mcp.ts`) — type-checking (four projects: app, node, mcp, core) is the first gate; the CI/image build fails on any type error.
- `bun run lint` — oxlint with `--deny-warnings` and `--report-unused-disable-directives` (React, TypeScript and JSDoc rules, plus the project rules `nata/require-jsdoc`, `nata/check-param-names` (`oxlint/plugin.ts`) and `nata/structure` (`oxlint/structure.ts`), whose valid/invalid cases are tested in `src/shared/tests/unit-test/lint`) enforces hook rules and TS correctness.
- **SonarQube (dev only).** `bun run sonar` (`sonarqube/scan.sh`) runs `test:coverage`, starts SonarQube afterwards (its JVM would starve the tests if it ran first) and scans `src`, `mcp` and `scripts` as one project (`nata`) with bun's `coverage/lcov.info`; `bun run sonar:setup` does the one-time setup (admin password and a user token kept in the git-ignored `sonarqube/.env`) and `bun run sonar:export` writes the issues to `sonarqube/ISSUES.md`. The services run only under the Compose `development` profile and are bound to `127.0.0.1` (see [SECURITY.md](SECURITY.md)); the project is kept at **0 issues** (fix the code, or `// NOSONAR: <reason>` where a rule is wrong for the case). Details: [`sonarqube/README.md`](../sonarqube/README.md).
- `bun audit` (full tree and `--prod`) — must report **"No known vulnerabilities found"**; enforced by `overrides` for transitive dev/build advisories. See [SECURITY.md](SECURITY.md).

**Definition of done** for a change (full list: [PRINCIPLES.md](PRINCIPLES.md) and [CONTRIBUTING.md](../CONTRIBUTING.md)): `bun run check`, `bun run format:check`, `bun run test`, `bun run test:coverage` then `bun run check:coverage`, `bun run test:e2e` when a user flow changed, `bun run build`, `bun audit` clean, and the docs and `CHANGELOG.md` updated. There is no CI workflow in the repository, so these run locally.

**Functional verification (manual, Chromium)**

- Open-folder flow: scan, chronological order, DB creation, session restore on reopen.
- Assign in both **copy** and **cut** modes, including a forced filename collision to confirm the `_1`/`_2` suffix.
- **Undo** in both modes (delete duplicate vs. move-back), and undo across a collision-suffixed name.
- Folder add (name-validation rejections), remove (recursive, mapping/undo cleanup).
- RAW previews across formats (embedded-preview path vs. libraw fallback), the 20 s timeout, and the all-white guard.
- DB **reset** paths: hand-corrupt the JSON, downgrade the `version`, and confirm the warning toast + fresh DB.

**Deployment verification**

- `docker compose up -d --build`, then confirm `/healthz` returns `ok`.
- Assert the response-header table (§11.3) with `curl -I` against a running container (headers are described as "verified live").
- Confirm cross-origin isolation is active (`self.crossOriginIsolated === true`) so WASM workers get `SharedArrayBuffer`.
- Confirm hashed `/assets/*` are `immutable` and HTML/`sw.js`/manifest are `no-cache`.

(since 2026-12-13: the Playwright and unit tests once listed here as future automation now exist; see above.)

---

## 15. Observability

By design there is **no telemetry and no network egress** — nothing about the user or their files leaves the browser. Operational visibility is therefore local:

- **In-app status toasts** (`statusStore`) surface every DB/folder/file operation to the user in real time (loading/success/error, in the UI language).
- **Console diagnostics**: services log with prefixed tags (`[DB]`, `[Hook]`, `[PWA]`, `[MCP]`) for corrupt-DB, version-mismatch, folder-not-found, metadata-extract, and RAW-decode failures.
- **Operation log**: the last 50 `SortOperation`s (with `success`/`error`) are persisted in the DB and rendered in the `OperationLog` component and `Stats`. Calls an AI agent made through the MCP bridge are appended to `.nata-sort-mcp-log.jsonl` in the project folder (last 1,000 lines, names and counts only).
- **Server side**: nginx writes access/error logs to stdout/stderr (`/healthz` is excluded); `/healthz` drives the Docker `HEALTHCHECK` and compose healthcheck; container logs are rotated (`json-file`, 10 MB × 3).

There is no server-side request/response logging of user content because the server never receives any.

---

## 16. Known limitations & future work

**Current limitations**

- **Chromium-only.** Firefox/Safari lack `showDirectoryPicker`; the app cannot run there (clear error shown).
- **Top-level scan only.** Sub-folders are not recursed; only the opened folder's direct children are scanned.
- **Some files have no preview.** HEIC, TIFF and JPEG 2000 beyond the limits of §4.4.1, a damaged file, and HEIC or a video whose codec needs the device's decoder where the device has none. They can still be sorted.
- **Software decoding can be slow.** A large video that WebCodecs does not take is decoded on the CPU; the player then drops pictures to keep up. NATA does not convert video.
- **The full RAW decode is limited to files up to 80 MB.** The embedded-preview path is the usual route for almost every RAW.
- **No schema migration.** A `DB_VERSION` bump is a hard reset by design.
- **Undo depth 20; operation log 50.** History beyond those bounds is dropped.
- **HSTS only matters over HTTPS** behind a TLS terminator; `style-src 'unsafe-inline'` is required by Tailwind.

**Future work**

- Optional recursive scan with a depth cap.
- A configurable undo depth / operation-log size.
- A migration path (rather than reset) for future DB schema bumps.

---

## 17. Related documents

- [ARCHITECTURE.md](ARCHITECTURE.md) — system structure, component composition, data flow at a higher altitude.
- [DESIGN.md](DESIGN.md) — UI/UX, design tokens, layout, accessibility, PWA presentation.
- [SECURITY.md](SECURITY.md) — threat model, CSP rationale, dependency-audit findings and fixes, hardening controls.

### Source map (quick links)

| Concern | File |
|---|---|
| Session engine | [`src/core/session/services/session.service.ts`](../src/core/session/services/session.service.ts) (composition) · the topic services beside it · [`session.types.ts`](../src/core/session/types/session.types.ts) |
| React binding | [`src/app/binding/useSessionFacade.ts`](../src/app/binding/useSessionFacade.ts) |
| Ports | [`src/core/ports`](../src/core/ports/index.ts) |
| DB | [`project-db.store.ts`](../src/core/db/stores/project-db.store.ts) · [`db-session.store.ts`](../src/core/db/stores/db-session.store.ts) · [`db-file.service.ts`](../src/core/db/services/db-file.service.ts) · [`db-state.helpers.ts`](../src/core/db/helpers/db-state.helpers.ts) |
| Metadata | [`src/core/media/services/metadata.service.ts`](../src/core/media/services/metadata.service.ts) |
| RAW decode | [`src/app/platform/raw-decoder.ts`](../src/app/platform/raw-decoder.ts) · [`raw-embedded.ts`](../src/app/platform/raw-embedded.ts) · [`worker-pool.ts`](../src/app/platform/worker-pool.ts) · [`raw-preview.worker.ts`](../src/app/platform/raw-preview.worker.ts) |
| Image and video decode | [`image-decoder.ts`](../src/app/platform/image-decoder.ts) · [`image-decode.worker.ts`](../src/app/platform/image-decode.worker.ts) · [`video-player.ts`](../src/app/platform/video-player.ts) · [`video-info.ts`](../src/app/platform/video-info.ts) · [`engines/`](../src/app/platform/engines) · [`scripts/engines/`](../scripts/engines) |
| Format registry | [`src/core/media/constants/`](../src/core/media/constants) · [`file-formats.helpers.ts`](../src/core/media/helpers/file-formats.helpers.ts) |
| Status store | [`src/shared/stores/status.store.ts`](../src/shared/stores/status.store.ts) |
| Name safety | [`src/core/folders/helpers/folder-name.helpers.ts`](../src/core/folders/helpers/folder-name.helpers.ts) |
| Types | [`src/core/project/types/project.types.ts`](../src/core/project/types/project.types.ts) · [`src/core/media/types/media.types.ts`](../src/core/media/types/media.types.ts) |
| Audit log writer | [`src/core/project/services/audit.service.ts`](../src/core/project/services/audit.service.ts) |
| MCP server and package | [`mcp/`](../mcp) · [`scripts/build-mcp.ts`](../scripts/build-mcp.ts) |
| Tests and checks | [`bunfig.toml`](../bunfig.toml) · [`src/test/`](../src/test) · [`playwright.config.ts`](../playwright.config.ts) · [`scripts/`](../scripts) (`check-*.ts`, `coverage-baseline.json`, `source-scan.ts`) · [`oxlint/`](../oxlint) |
| Static analysis (dev) | [`sonarqube/`](../sonarqube) · [`docker-compose.yml`](../docker-compose.yml) (profile `development`) |
| Container + nginx config | [`Dockerfile`](../Dockerfile) · [`docker-compose.yml`](../docker-compose.yml) |
| Build config | [`vite.config.ts`](../vite.config.ts) |
