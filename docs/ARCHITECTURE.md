# System Architecture

The end-to-end design of **NATA** — a 100% client-side photo & video sorter that runs entirely in a Chromium browser, backed by a single hardened static-file container for delivery.

Version 2.12.0 · Last audited against the code 2026-12-24 · Status: Living document

> **Guiding principles.** This document and the codebase follow six code principles — **Clean Code**, **YAGNI**, **DRY**, **KISS**, **Semantic** naming/HTML, and **A11y** (accessibility). The architecture embodies them as a single-view, backend-free design (YAGNI/KISS), one headless session plus one status store with no duplicated state (DRY), and clear module boundaries with meaningful names (Clean Code/Semantic). Full definitions: **[PRINCIPLES.md](PRINCIPLES.md)**.

---

## 1. Overview & guiding principles

NATA is a **single-page application (SPA)** that reads, previews, orders, and re-files the user's local photos and videos **without ever uploading them**. All file access happens through the browser's [File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_Access_API) (`window.showDirectoryPicker`); all decoding, metadata extraction, and sorting logic runs on the user's own machine. The only server involved is a tiny static-file host that ships the compiled bundle — it never sees a single photo.

The architecture is shaped by a handful of non-negotiable principles.

| Principle | How it is realized |
| --- | --- |
| **Local-first, zero egress** | No backend API, no telemetry, no analytics, no network calls after the initial asset load. `connect-src` in the CSP is restricted to `'self' blob: data:` plus the loopback WebSocket of the opt-in AI-agent (MCP) bridge (`ws://127.0.0.1:41174`, `ws://localhost:41174`). Files are read from and written to the user's chosen directory via native handles. |
| **The browser is the runtime** | Heavy work (RAW demosaicing, picture and video decoding, EXIF parsing) is done in-page with WASM. Cross-origin isolation (COOP+COEP+CORP) is enabled so `SharedArrayBuffer` is available to the WASM workers. |
| **Single source of truth per concern** | Durable project state lives in one JSON file inside the opened folder; live application state lives in one headless session (`core/session`); transient UI toasts live in one Zustand store. |
| **Fail safe, never destructive** | Copy is the default mode; collisions never overwrite (a `_1`, `_2`, … suffix is appended); every sort is undoable; a corrupt/incompatible database is copied aside (`.nata-sort-db.unreadable-<time>.json`) and reset with a visible warning rather than trusted, and one written by a newer version is left untouched (nothing is saved to it). |
| **Minimal, hardened delivery** | One container, one nginx process, GET/HEAD only, strict CSP, non-root user, read-only root filesystem. See [SECURITY.md](SECURITY.md) and [§14](#14-deployment-architecture). |
| **Chromium-only, by necessity** | The File System Access API is unavailable in Firefox/Safari, so the app requires a Chromium-based browser (Chrome/Edge/Opera) and detects/handles its absence gracefully. |

The codebase is deliberately **thin and layered** in three layers: a presentational React tree (`features`, `shared`), a thin adapter that wires the browser platform and binds state to React (`app`), and a headless TypeScript **engine** (`core`) that owns the session, the project files and the media knowledge, talks to the platform only through ports, and also runs under plain Node for the MCP server (see [§16](#16-layers-and-the-engine-srccore)). Routing is a small React Router setup (one screen, at `/` (the `welcome` feature) and `/project/:projectId?` (the `project` feature), with routes discovered from each feature's `routes.ts`), there is no global client-state framework beyond a few small Zustand stores, and no server-side application logic.

---

## 2. System context

```mermaid
graph TB
    user([User])

    subgraph browser["Chromium browser (Chrome / Edge / Opera)"]
        direction TB
        spa["NATA SPA<br/>React 19 + TypeScript"]
        wasm["WASM workers<br/>NATA engines: LibRaw · FFmpeg · JPEG 2000 · JPEG XL · VC-5"]
        sw["Service Worker<br/>(Workbox precache)"]
        spa --- wasm
        spa --- sw
    end

    subgraph disk["User's local filesystem (chosen folder)"]
        direction TB
        media["Top-level images & videos"]
        subfolders["Sort sub-folders 1..9"]
        db[(".nata-sort-db.json")]
    end

    subgraph edge["Public edge (optional)"]
        tls["TLS terminator<br/>Cloudflare / LB / Caddy / Traefik"]
    end

    subgraph container["Single Docker container"]
        server["nginx (unprivileged)<br/>static server (:8080)"]
        dist["/usr/share/nginx/html (compiled SPA + WASM)"]
        server --- dist
    end

    user -->|interacts, keyboard 1-9| spa
    user -->|"grants folder access<br/>(showDirectoryPicker)"| browser
    browser <-->|"read / write files<br/>File System Access API"| disk
    browser -.->|"initial load only<br/>HTML/JS/CSS/WASM"| tls
    tls -.->|"forward"| server
    browser -.->|"direct load<br/>(no proxy)"| server

    classDef store fill:#1f2937,stroke:#60a5fa,color:#e5e7eb;
    class db,dist store;
```

**Trust boundaries.** The photo data never crosses the network boundary — the dotted edges carry only the static application assets, and only on the first load (thereafter the service worker serves them offline). The solid edge between the browser and the local filesystem is the only path media travels, and it stays entirely on the user's device.

---

## 3. Module & component map

The `src` tree is organized by layer: an app shell (entry point, discovered routes, browser platform, the React binding), the engine (`core`: session, project, catalog, collections, db, files, folders, recent, media, ports), the feature modules (UI, see the table in [§16](#16-layers-and-the-engine-srccore)), and shared primitives, stores and helpers.

```mermaid
graph TD
    main["app/main.tsx<br/>bootstrap + installApp + SW register"]
    routes["app/routes<br/>MainLayout + SessionLayout"]
    facade["app/binding/useSessionFacade.ts<br/>React binding"]
    agent["features/mcp-bridge<br/>AgentBridge (AI agent)"]
    page["features/welcome + project + feature modules<br/>WelcomePage, ProjectPage, editor, viewer, ... (UI only)"]

    subgraph adapter["app/platform + app/session"]
        browser["browser ports<br/>localStorage · IndexedDB · RAW decoder · picker"]
        notices["notices.ts<br/>code → toast"]
    end

    subgraph engine["src/core (headless engine)"]
        session["core/session/services/session.service.ts<br/>createSession() composes the topic services"]
        project["core/project<br/>domain model · audit log"]
        siblings["core/catalog · collections · db<br/>files · folders · recent"]
        media["core/media<br/>formats · metadata"]
        ports["core/ports<br/>FolderPort · KeyValuePort · RecordStorePort · DecoderPort · Notice"]
    end

    subgraph shared["shared/"]
        store["stores/*.store.ts<br/>small Zustand stores"]
        prim["components/ui/* (in-house primitives)"]
    end

    main --> routes
    main -->|installApp: configureCore| browser
    routes --> facade
    routes --> page
    facade --> session
    page --> prim
    page --> store
    session --> project
    session --> siblings
    session --> media
    siblings --> project
    project --> ports
    media --> ports
    browser -.->|implements| ports
    ports -.->|notify| notices
    notices --> store

    routes --> agent
    agent -->|"calls the session's actions"| facade
    agent -.->|"WebSocket 127.0.0.1:41174 (opt-in)"| mcp["mcp/server.ts (Node)<br/>MCP tools over stdio"]
    mcp -.->|"no tab: the same engine over node:fs"| siblings

    classDef ctrl fill:#0b3d2e,stroke:#34d399,color:#e5e7eb;
    class session ctrl;
```

**Reading the graph.** The pages of the session routes, `WelcomePage` (`/`) and `ProjectPage` (`/project/:projectId?`) (the route's page; `App.tsx` only mounts the providers and the router), receive one `session` prop (built once by `useSessionFacade()` in `src/app/binding`, owned by the route layout `SessionLayout`, and handed to each page by the wrapper `withSession`) and passes slices of the returned state and callbacks down to presentational components as props. The session is the only module that drives the project and media engines; components never call the `core/db` writers or `extractMetadata` directly. The engine never imports the app: it reaches the browser through the ports that `installApp()` hands over with `configureCore`, and reports with notices that `app/session/notices.ts` turns into toasts. The `statusStore` is the one side channel: the notices land there, and `StatusIndicator` reads from it. The AI agent bridge (`AgentBridge`, mounted by `SessionLayout`) drives the same session actions as the UI when the opt-in MCP connection is on (see [§7.5](#75-the-ai-agent-mcp-bridge)).

---

## 4. Runtime React tree

`src/app/main.tsx` initializes i18n (the side-effect import of `src/app/i18n`), calls `registerPwa()` ([`pwa.store.ts`](../src/shared/stores/pwa.store.ts)), which registers the generated service worker (`/sw.js`) after the page has loaded (production only), calls `installApp()` (browser ports and notices for the engine, see [§16](#16-layers-and-the-engine-srccore)), then mounts the tree:

```mermaid
graph TD
    root["createRoot(#root)"]
    strict["React.StrictMode"]
    app["App"]
    eb["GlobalErrorBoundary"]
    tp["ThemeProvider<br/>defaultTheme=dark · storageKey=nata-sort-theme"]
    tt["TooltipProvider"]
    rp["RouterProvider"]
    ml["MainLayout<br/>Navbar · UpdateBanner · StatusIndicator · Outlet"]
    sb["SessionLayout (useSessionFacade, AgentBridge, error banner)"]
    wpage["WelcomePage (/)"]
    page["ProjectPage (/project/:id)"]

    root --> strict --> app --> eb --> tp --> tt --> rp --> ml --> sb
    sb --> wpage
    sb --> page

    wpage --> welcome["WelcomeView (start screen, recent projects)"]
    page --> editor["EditorView"]
    editor --> pv["ProgressBar"]
    editor --> cv["ContentViewer / GridView + Filmstrip"]
    editor --> fm["FolderManager"]
    editor --> mp["MetadataPanel · OperationLog · Stats"]
    editor --> sbar["StatusBar"]
    editor --> mab["MobileActionBar"]
```

- **`StrictMode`** double-invokes effects in development; the binding is written to tolerate this (one session is created per mounted `SessionLayout` and disposed on unmount; the session's decode/metadata queues are guarded by `Set`s, and its blob URLs are revoked on dispose).
- **`GlobalErrorBoundary`** catches render-time exceptions and shows a recoverable error UI instead of a blank page.
- **`ThemeProvider`** manages the light/dark theme (no system-follow option; default dark, persisted under `localStorage["nata-sort-theme"]`), plus the accent (`nata-sort-accent`) and "Reduce motion" (`nata-sort-reduce-motion`) choices. It sets `data-theme`, `data-accent` and `data-reduce-motion` on `<html>`, which drive the OKLCH design tokens in `tokens.css`; `theme-init.ts` does the same before first paint (see [§13](#13-build--bundling)).
- **`WelcomePage`** (`/`, module `welcome`) is the **start screen** (`WelcomeView`: pick or drop a folder, recent projects). Once a project opens it moves to `/project/<id>` (state `fromWelcome`); a project still open when it appears (Back) is closed.
- **`ProjectPage`** (`/project/:projectId?`, module `project`) is the **workspace** (`EditorView`, see [§11](#11-component--ui-layer-view)); with nothing open yet (a refresh) it shows the splash or the resume prompt first. When the start screen handed the project over, it lifts away over the workspace as it slides in.

---

## 5. State management

NATA keeps three distinct kinds of state, each in exactly one place. Understanding the split is the key to the whole app.

### 5.1 The three state homes

| State kind | Home | Lifetime | Examples |
| --- | --- | --- | --- |
| **Live application state** | The session ([`createSession()`](../src/core/session/services/session.service.ts), read in React through [`useSessionFacade`](../src/app/binding/useSessionFacade.ts)) | The mounted session | `photos`, `currentIndex`, `folders`, `sortedPhotos`, `moveMode`, `operations`, `undoStack`, `rawPreviewUrls`, `metadataByKey`, `selectedKeys`, the catalog marks and the view filter |
| **Open-project flag (top bar)** | [`useProjectStore`](../src/shared/stores/project.store.ts) (Zustand): project name, `close` callback and the project menu's `actions` (the id in the recent list, `rename`, `switchTo`), set by the `project` module (`useProjectMenu`) while a project is open | While a project is open | Lets the navbar show the project menu (Rename project, Switch project, Close project) without owning the session. The Filter button talks to the editor through `useViewMode` (`filterOpen`, `filterCount`) |
| **Recent projects** | [`recent.service.ts`](../src/core/recent/services/recent.service.ts) over the `RecordStorePort` (IndexedDB, directory handles) | Across reloads, per browser profile | Start-screen list; separate from the project DB |
| **Transient UI feedback** | [`status.store.ts`](../src/shared/stores/status.store.ts) (Zustand) | Seconds (auto-expire) | Toasts and, for file activity (icon `file`/`db`), the `ActivityIndicator`; the engine's [`saves.store.ts`](../src/core/project/stores/saves.store.ts) counts in-flight user-visible project writes ("Saving…", read with `usePendingSaves`) and `shared/lib/activity.ts` derives the phase (loading > saving > saved; failures are toasts) |
| **Durable project state** | `.nata-sort-db.json` (on disk, via [`project-db.store.ts`](../src/core/db/stores/project-db.store.ts)) and the shared catalog `.creative-suite.json` (ratings, flags, labels, folder collections; `core/catalog`) | Across reloads/sessions | Folders, per-file sort mapping, mode, `currentIndex`, operation log, metadata cache, stats; marks and collections in the catalog |

The **session** (`createSession()` in [src/core/session/services/session.service.ts](../src/core/session/services/session.service.ts), composed from topic services of at most 300 lines each, framework-free) plays the controller in an MVC-ish sense: `ProjectPage` and its children are the view, the engine's services (`core/project`, `core/media`) are the model/IO layer, and the session wires them together and owns all mutable session state (immutable state objects, `subscribe`, actions, events). `useSessionFacade` in `src/app/binding` is the only React part: it creates one session per mounted page, reads its state with `useSyncExternalStore` and returns the flat `FileSystemHook` object the UI consumes. See [§16](#16-layers-and-the-engine-srccore) for the layers.

### 5.2 Why Zustand only for small UI state

The Zustand stores in `src/shared/stores` (status, project, view mode, PWA, MCP, settings dialog, shortcut hints) stay small. The status store is the oldest of them. It exists so that **non-React code** can push a toast without prop-drilling a setter: the engine raises notices, `app/session/notices.ts` calls its plain function helpers (`addStatus`, `clearStatus`, which call `useStatusStore.getState()` under the hood). Activity successes clear after `SUCCESS_MS` (3 s); failures stay as dismissible toasts. Everything else — the actual sorting model — lives in the session, not in Zustand, because it is tightly coupled to file handles and queues that must not trigger renders.

### 5.3 State and coordination inside the session

The session draws a careful line between **state** (what the UI renders; every change notifies subscribers once per tick) and **coordination data** the UI never reads, kept in a plain runtime object (`SessionRuntime`, made by `createRuntime()` and shared by the topic services as `rt`; nothing to re-render). Effects of the old hook became explicit steps in the action that changes a value, or `watch(deps, run)` watchers that run after a state change (lazy metadata, RAW decode and thumbnails, folder collections).

| Held in **state** (drives render) | Held in the **runtime object** `rt` (no notification) |
| --- | --- |
| `photos`, `currentIndex`, `folders`, `sortedPhotos` | the opened directory handle (`rt.rootHandle`) and the map of folder handles (`rt.folderDirHandles`) |
| `moveMode`, `operations`, `undoStack` | the RAW decode queues and the sets of keys already decoded, in flight or failed (`rawDecodeQueue`, `rawInFlight`, `failedRawDecodes`, …) |
| `isLoading`, `error`, `isDecodingRaw`, `sortingKeys` | the in-flight metadata keys (`metaQueue`) and the mutable metadata cache (`metadataCache`) persisted to disk |
| `rawPreviewUrls`, `rawThumbUrls`, `metadataByKey` | folder-collection snapshots (`snapshots`), the sorting set and other flags |

Directory **handles are never persisted** and the log holds none: they are non-serializable and session-scoped, so they are re-acquired on each folder open (the photos and folders in state carry a handle each, but `SortOperation` and the on-disk schema hold *no* handles, see [§10](#10-domain-data-model)).

The binding returns a flat `FileSystemHook` ([`shared/types/file-system.types.ts`](../src/shared/types/file-system.types.ts)): the state slices plus the actions (`loadDirectory`, `addFolder`, `assignPhotoToFolder`, `undoLastOperation`, `navigatePhoto`, …) and a few selectors (`getCurrentPhoto`, `getCurrentFolder`, `getOperationStats`). The route layout `SessionLayout` (`src/app/routes`) holds it and `with-session.tsx` passes it to `WelcomePage` and `ProjectPage` as the `session` prop.

---

## 6. Primary data-flow sequences

### 6.1 Open folder & scan

```mermaid
sequenceDiagram
    actor U as User
    participant A as WelcomeView
    participant B as useSessionFacade
    participant H as session (core)
    participant FS as File System Access API
    participant DB as core/db (project-db.store)
    participant EX as metadata (core/media)

    U->>A: click "Choose Photo Folder" (or drop a folder)
    A->>B: loadDirectory()
    B->>FS: pickDirectory() → showDirectoryPicker()
    FS-->>U: native folder-permission prompt
    U-->>FS: grant
    FS-->>B: root dirHandle
    B->>H: openFolder(dirHandle)
    H->>H: revoke old blob URLs, reset queues/undo
    H->>DB: initProjectDatabase(dirHandle)
    DB->>FS: read/create .nata-sort-db.json
    DB-->>H: CompleteProjectState (folders, mapping, cache, ...)
    loop dirHandle.values() (top-level only)
        H->>FS: getFile() for each supported image/video
        H->>H: build PhotoFile (no blob URL yet)
    end
    H->>EX: extractMetadata() for files missing cached date (8 concurrent, header-only)
    EX-->>H: capture dates
    H->>H: sort chronologically (dateTaken, fallback lastModified)
    H->>DB: updateDatabaseMetadata(cache)
    H->>FS: re-open each saved sort sub-folder handle
    H->>H: restore folders / mapping / mode / currentIndex / operations
    H->>H: shared catalog steps (marks, moved files found by fingerprint)
    H-->>A: state populated → workspace renders
```

Key points: scanning is **top-level only** (not recursive); a preview blob URL is made only when a photo is first shown (`photoUrl()` keeps at most 400 in an LRU), not at scan time; capture-date extraction is **concurrent (`METADATA_CONCURRENCY` = 8 workers), header-only (first 2 MB for images)**, and **cache-backed** so re-opening the same folder is near-instant; the final order is oldest-first by capture date, breaking ties by filename.

### 6.2 Assign / sort a photo

```mermaid
sequenceDiagram
    actor U as User
    participant CV as ContentViewer
    participant A as EditorView
    participant H as session (core)
    participant FS as File System Access API
    participant DB as core/db (project-db.store)

    U->>CV: press the folder's shortcut key (default 1..9) or tap its button
    CV->>A: onAssign(currentIndex, shortcut)
    A->>H: assignPhotoToFolder(index, folderId)
    H->>FS: applyAssign → getUniqueFileName(targetDir, name)  %% collision-safe
    alt moveMode = "cut"
        H->>FS: handle.move() (or copy-then-delete fallback)
        H->>FS: re-acquire handle at new location
        H->>H: update the photo's handle and movedPaths
    else moveMode = "copy" (default)
        H->>FS: writeFileTo(targetDir, uniqueName, file)
    end
    H->>H: update sortedPhotos, operations, undoStack (max 20), advance currentIndex
    H->>DB: updateDatabaseAfterOperation(...)  %% enqueued write
    DB->>FS: read-modify-write .nata-sort-db.json
    H-->>A: state updates → advance to next photo
```

The session advances `currentIndex` as soon as the file operation succeeds (a photo already being sorted is skipped, so key auto-repeat cannot run one copy twice); the DB write is **serialized** (see next). On failure, a `success:false` operation is still logged and persisted so the operation log reflects reality, and the view stays on that photo. A batch (`batchAssignToFolder`, `sortPhotosTo`) goes through the same path. **Undo** (`Ctrl/Cmd+Z`) reverses the last entry (one sort or one batch) — moving cut files back to root, or deleting the copied duplicates — and pops the undo stack (bounded at `MAX_UNDO` = 20 entries).

### 6.3 Persist to disk (single-writer)

```mermaid
sequenceDiagram
    participant H as session (many callers)
    participant Q as writeChain (promise queue)
    participant DB as writeDatabaseFile
    participant FS as File System Access API

    Note over H,Q: assign, undo, folder add/remove, mode change, metadata flush, collection snapshots
    H->>Q: enqueue(task A)
    H->>Q: enqueue(task B)  %% e.g. key held down → rapid-fire
    H->>Q: enqueue(task C)
    Q->>DB: run A: load → modify → write
    DB->>FS: createWritable → write JSON → close
    Q->>DB: run B (only after A settles)
    Q->>DB: run C (only after B settles)
    Note over Q: a rejected task does not break the chain
```

Every mutation is a **read-modify-write of the same JSON file**. Running them concurrently would interleave reads and writes and silently drop updates (very easy to trigger by holding a shortcut key). `core/db` funnels *all* writes through a single `writeChain` promise (`enqueue()` in `db-session.store.ts`) so they execute strictly one at a time — see [§9](#9-persistence-architecture-single-writer-promise-chain).

---

## 7. Project and media engines

The engines are **framework-free modules** (no React, no DOM) that the session calls. Each owns one concern.

### 7.1 `core/db` — persistence

[src/core/db/stores/project-db.store.ts](../src/core/db/stores/project-db.store.ts) (the writers) with [`services/db-file.service.ts`](../src/core/db/services/db-file.service.ts) (load, sanitize, write the file) and [`stores/db-session.store.ts`](../src/core/db/stores/db-session.store.ts) (the write chain, the read-only mark, the outside-change check). Owns `.nata-sort-db.json` (schema `DB_VERSION = "2.0"`, `MAX_OPERATIONS = 50`; the older file names `nata-sort-db.json`, `nata-photo-db.json`, `photo-sorter-db.json` are still read). Public surface (exported by `@/core/db`): `initProjectDatabase`, `updateDatabaseAfterOperation`, `updateDatabaseFolders`, `updateDatabaseMode`, `updateDatabaseMetadata`, `updateDatabaseCollections`, plus `dbChangedOutside`, `acceptDbOnDisk` and `holdDbAutosave` for changes made to the file outside NATA. All writes go through `enqueue()`/`writeChain` (via the internal `mutateDatabase()` read-modify-write helper). The load path validates shape + version, then runs `sanitizeState()` which strips prototype-pollution keys (`__proto__`/`constructor`/`prototype`) via `safeRecord()` into `Object.create(null)` maps, bounds every collection (`MAX_SORTED_ENTRIES`/`MAX_METADATA_ENTRIES` = 100 000, `MAX_FOLDERS` = 1 000, operations sliced to 50), and coerces `moveMode`/`currentIndex` to safe defaults. A missing file starts a new database. A corrupt or version-mismatched file is first copied aside (`keepUnreadableDatabase`) and then replaced, with a visible notice; a file from a newer major version, or one that could not be copied aside, is never replaced (the session works in memory and saves nothing to it). The load never throws.

### 7.2 `metadata.service.ts` — metadata & chronology

[src/core/media/services/metadata.service.ts](../src/core/media/services/metadata.service.ts). `extractMetadata(file, deep = false)` dispatches on category:

- **Images**: reads only the first `MAX_HEADER_BYTES` (2 MB) slice and parses with `ExifReader` (`expanded: true`) — camera make/model, lens, ISO, shutter, aperture, focal length, capture date, dimensions, megapixels. For RAW files EXIF only holds the embedded thumbnail's size, so with `deep = true` the true dimensions come from the `DecoderPort` (`rawDimensions`); HEIC, TIFF and JPEG 2000 ask it only when EXIF has no size.
- **Video**: asks `DecoderPort.videoInfo`, which reads the headers with the video engine ([§12.3](#123-video-playback-and-metadata)) — duration, frame rate, codecs, bitrate, dimensions, and the container's date and camera tags.

It also exports `parseCaptureDate` (the chronological sort key, in `core/media/helpers/metadata.helpers.ts`); `parseFlexibleDate` (internal to that file) normalizes the many date shapes EXIF and video containers emit (`"2023:01:02 13:04:05"`, ISO 8601, `"UTC …"`). The display formatters (`formatFileSize`, `formatDate`, `formatDay`, `formatTimestamp`, `formatDuration`, `formatBitrate`) are UI code in [`features/media/helpers/metadata-format.helpers.ts`](../src/features/media/helpers/metadata-format.helpers.ts).

### 7.3 `raw-decoder.ts` — RAW preview

[src/app/platform/raw-decoder.ts](../src/app/platform/raw-decoder.ts) is one part of the browser's side of the engine's `DecoderPort` (`app/platform/decoder.ts`: `rawDimensions`, `decodeRaw`, `rawThumbnail`, `videoInfo`, `openVideo`), which sends each file by its format to the RAW decoder, to `image-decoder.ts` (HEIC, TIFF, JPEG 2000, JPEG XL) or to the video modules (`video-thumbnail.ts`, `video-info.ts`, `video-player.ts`) (the "raw" in the names is the first of these formats). It needs a canvas and WASM workers, so it lives in the adapter, not the engine. `decodeRawImage(file, opts?)` returns `{ url, sharp }` or `null`; its helpers `raw-embedded.ts` (the JPEG scan and the scaled decode, also used inside a worker), `worker-pool.ts` and `raw-preview.worker.ts` keep the embedded-preview decode off the main thread. Full detail in [§12](#12-previewdecoding-pipeline).

### 7.4 Supporting config & helpers

- [core/media/constants/](../src/core/media/constants) holds the format registry (`PHOTO_FORMATS` in `file-formats.constants.ts`, with the RAW and video families in `raw-formats.constants.ts` and `video-formats.constants.ts`) and [core/media/helpers/file-formats.helpers.ts](../src/core/media/helpers/file-formats.helpers.ts) reads it — each entry has `extensions`, `mimeTypes`, `label`, `category` (`standard | raw | vector | video | other`), `previewable` and an optional `decoder` (`heic | tiff | jp2 | jxl`; `.jxl` gets its decoder only in a browser that cannot show it); plus `isSupportedImage`, `isPreviewable`, `getFileFormatInfo`, and `needsDecoder` / `needsThumbnail`, which say where a picture comes from. HEIC/HEIF, TIFF and JPEG 2000 are **non-previewable** (Chromium cannot show them in `<img>`) and are decoded by the platform.
- [core/folders/helpers/folder-name.helpers.ts](../src/core/folders/helpers/folder-name.helpers.ts) — `validateFolderName()` rejects path separators, Windows-reserved punctuation, ASCII control chars, `"."`/`".."`, reserved device names (`CON`/`PRN`/`AUX`/`NUL`/`COM1-9`/`LPT1-9`), trailing dot/space, and names > 200 chars. Defense-in-depth on top of the File System Access API's own path-segment rejection. It returns a result with an i18n `code`, not text. `core/folders/helpers/shortcut.helpers.ts` validates a folder's sort key against `RESERVED_SHORTCUT_KEYS` and the other folders.
- [core/files/services/file-ops.service.ts](../src/core/files/services/file-ops.service.ts) (with `helpers/file-name.helpers.ts`) — the file helpers of [§8](#8-file-system-access-api-integration--handle-lifecycle).
- [shared/lib/utils.ts](../src/shared/lib/utils.ts) — `cn()` (clsx + tailwind-merge).

### 7.5 The AI agent (MCP) bridge

An opt-in connection that lets an AI agent drive NATA. It is **off by default** (Settings > MCP; the choice and the port are kept in `localStorage["nata.mcp"]` by [`mcp.store.ts`](../src/shared/stores/mcp.store.ts)) and the app opens no connection while it is off. It has two halves:

- **The tab** (`src/features/mcp-bridge`, shown to the user as "AI agent"). `AgentBridge` is mounted once by `SessionLayout`; `useAgentBridge` follows the Settings switch and lazily imports `services/bridge.service.ts`, which connects as a WebSocket client to `ws://127.0.0.1:<port>` (default **41174**, the port of `nata-sort` in `design-system/lib/mcp-bridge.ts`), says hello with the open project and retries with a growing pause. `services/dispatch.service.ts` runs each call, one at a time, through the same session actions as the UI (`sortPhotosTo`, `undoLastOperation`, …), and `bridge.service.ts` appends every call to the audit log `.nata-sort-mcp-log.jsonl` in the project folder (`core/project/services/audit.service.ts`, last 1,000 lines). The status shown in Settings (`off`, `waiting`, `connected`, `other-tab`; test id `mcp-status` in `McpTab`) is read from the same store. The wire protocol is shared with the server through [`shared/lib/mcp-bridge-protocol.ts`](../src/shared/lib/mcp-bridge-protocol.ts).
- **The server** ([`mcp/`](../mcp), run as `bun run mcp` or `node mcp/server.ts`, or by `npx -y <origin>/mcp` from the packed `dist/mcp`). `server.ts` starts the WebSocket `Bridge` (`bridge.ts`: one tab at a time, one call at a time, origins allowed from the app's own list, messages capped at 2 MiB) and registers the tools with the MCP SDK over stdio (`tools/register.ts`; `read.ts`, `sort.ts`, `schemas.ts`, `context.ts`): `get_status`, `list_folders`, `list_photos`, `set_marks`, `plan_sort`, `sort_photos`, `set_move_mode`, `create_folder`, `delete_folder` and `undo`, the resource `nata://project` and two prompts. Cut mode, sorts of more than 20 photos and folder deletion ask the user to confirm (`confirm.ts`). Without a tab, `disk.ts` reads a project folder and writes marks to the shared catalog over `node-folder.ts`, a `FolderPort` over `node:fs`, with the engine's own code (see [§16](#16-layers-and-the-engine-srccore)).

---

## 8. File System Access API integration & handle lifecycle

All local IO goes through native handles obtained from `window.showDirectoryPicker()`, a dropped folder (`droppedFolder`, which asks for write access) or a recent project's stored handle (permission re-requested on the click), seen by the engine as `FolderPort`/`FileHandlePort`. The engine keeps a small set of pure helpers for file operations and a disciplined handle lifecycle.

**Pure file helpers** (no session state) in [`core/files/services/file-ops.service.ts`](../src/core/files/services/file-ops.service.ts):

| Helper | Responsibility |
| --- | --- |
| `fileExists(dir, name)` (internal to the module) | Probe via `getFileHandle`, catch = false |
| `getUniqueFileName(dir, name)` | Append `_1`, `_2`, … so copies/moves never overwrite |
| `writeFileTo(dir, name, file)` | `createWritable → write → close`, returns the new handle |
| `moveFileHandle(...)` | Native `handle.move()` when available, else copy-then-delete |
| `applyAssign(...)` | One copy or cut of a photo into a sort folder (unique name + write/move), returns the created name and handle |
| `clearSortFolder(...)` | Empties a sort folder when it is removed |

**Handle lifecycle rules:**

- The **root** directory handle lives in `rootHandle`; **sort sub-folder** handles live in `folderDirHandles` (`Map<folderId, dirHandle>`). Both are fields of the session's runtime object (`rt.rootHandle`, `rt.folderDirHandles`), session-scoped, and neither is persisted.
- On every open, saved folders are **re-acquired** from disk by name; a folder that no longer exists is skipped with a warning, and its mappings are dropped.
- After a **cut**, the file handle is **re-acquired at its new location** so it is never stale, and the new place is recorded in `movedPaths` (`Folder/name`).
- **Blob URLs** for previews are created on first use by `photoUrl()` ([`shared/lib/photo-url.ts`](../src/shared/lib/photo-url.ts), an LRU of at most 400, keyed by the `File`) and **revoked** when the session says so (`photoUrlsCleared`, `photoUrlDropped`, `urlRevoked` events, handled in `useSessionFacade`) on reload/close/unmount, to avoid memory leaks; a failed `<img>` decode can request a fresh URL via `recreatePreviewUrl`.

Because the API is Chromium-only, `pickDirectory()` (`app/platform/folder-picker.ts`) guards on `"showDirectoryPicker" in window` and surfaces a clear localized error (`toast.browserUnsupported`) otherwise. A user-cancelled picker (`AbortError`) is treated as a no-op, not an error.

---

## 9. Persistence architecture (single-writer promise chain)

The durable project state is one file, `.nata-sort-db.json`, written **inside the opened folder**. Its shape (`CompleteProjectState`) holds: `version`, `folders[]`, `sortedPhotos` (keyed by **file name**), `moveMode`, `currentIndex`, `operations[]` (max 50), an optional `metadataCache`, optional `collectionSnapshots` (what NATA last wrote for each folder's collection in the shared catalog), `stats`, and a `timestamp`.

The central design decision is the **single-writer promise chain**:

```ts
let writeChain: Promise<unknown> = Promise.resolve();

const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
  const run = writeChain.then(task, task);   // run after the previous task, pass or fail
  writeChain = run.then(() => undefined, () => undefined); // keep the chain alive on rejection
  return run;
};
```

Every mutating export (`initProjectDatabase`, `updateDatabaseAfterOperation`, `updateDatabaseFolders`, `updateDatabaseMode`, `updateDatabaseMetadata`, `updateDatabaseCollections`) wraps its read-modify-write in `enqueue()`. This guarantees **serialized, non-interleaving writes** even under rapid-fire input, and a rejected task never stalls the queue. Writes themselves are atomic-ish: `getFileHandle({create:true}) → createWritable() → write(JSON) → close()`. Metadata persistence is additionally **debounced 1500 ms** (`METADATA_PERSIST_DEBOUNCE_MS`) in the session so lazy extraction doesn't thrash the disk.

The **load path is defensive** because the file is untrusted input (it lives in a user-writable folder and could be corrupt or crafted): `isValidState` shape check → version check (an unusable file is copied aside before it is replaced; a newer one is left alone) → `sanitizeState` (prototype-pollution stripping + collection bounds + scalar coercion). The file's modification time is remembered, so a change made outside NATA (another app, an editor, an AI agent) is noticed when the window becomes visible again (`windowFocused`, see `useSessionFacade`) and offered as reload or keep-mine. See [SECURITY.md](SECURITY.md) for the threat model behind these guards.

---

## 10. Domain data model

The core types ([src/core/project/types/project.types.ts](../src/core/project/types/project.types.ts)) draw a hard line between **session objects** (which hold handles and `File`s) and **persistable records** (which hold none).

```mermaid
classDiagram
    class PhotoFile {
        number id
        string key  «file name, stable mapping key»
        string name
        FileHandlePort handle
        File file
        number size
        FileFormatConfig format
        PhotoMetadata metadata
    }
    class SortFolder {
        string id  «crypto.randomUUID»
        string name
        string|null shortcut  «default "1".."9", any free key»
        string color  «bg-folder-1..7 token class, a #rrggbb hex, or legacy bg-folder-8»
        number createdAt
        FolderPort|null dirHandle
    }
    class SortOperation {
        string photoName
        string folderId
        string folderName
        MoveMode mode
        boolean success
        string error?
        number timestamp
    }
    class ProjectState {
        string version
        folders[]  «handle-free»
        SortedMapping sortedPhotos
        MoveMode moveMode
        number currentIndex
        number timestamp
    }
    PhotoFile --> FileFormatConfig
    PhotoFile --> PhotoMetadata
    ProjectState --> SortOperation
```

`SortedMapping` is `{ [photoKey: fileName]: folderId }` — keying by **file name** (not array index) is what makes the mapping survive reloads and re-sorts. `SortOperation` and the persisted `folders[]` deliberately hold **no handles or `File` objects**, so they round-trip through `JSON.stringify` intact.

---

## 11. Component & UI layer (view)

`WelcomePage` and `ProjectPage` are the only view modules that receive the session; everything else under `components/` is presentational and prop-driven.

- **Layout**: a flat 48 px `Navbar` (the NATA mark, or with a project open the project menu — Rename, Switch, Close —; the Single/Grid switch and the Filter button while a project is open; main-view links only while there are several and no project is open; the GitHub link on the start screen; and the help/settings buttons that open the Settings dialog: Shortcuts, Appearance (language, theme, accent, reduce motion), MCP, About, Changelog) over a full-height `main`; `UpdateBanner` and the toast region (`StatusIndicator`) come from `MainLayout`. `EditorView` follows the **width**, not the pointer: from 1080 px a 240 px folders panel (`FolderManager`), the canvas (view toggle, `ContentViewer` / `GridView`, `Filmstrip`) and a 280 px details panel (`MetadataPanel`, `OperationLog`, `Stats`); from 720 px the folders panel and the canvas, with the details panel floating in from the right when its toolbar button is pressed; below 720 px one column where the panels open as sheets (`DialogContent`), a fixed `MobileActionBar` shows one colored button per folder, and the 24 px `StatusBar` (activity indicator and photo counts) is hidden, the activity indicator moving to the top bar. Each panel renders in one place only (`useMediaQuery`). See [UI-Design.md](UI-Design.md).
- **Keyboard & touch** (`useViewerKeys` in `ContentViewer`, `useEditorKeys` in `EditorView`): `←/→` navigate, `Space` = next, each folder's own key (default `1`–`9`, any free key; keys in `RESERVED_SHORTCUT_KEYS` are refused) assigns to that folder, `P`/`X` pick/reject and `Shift`+digit rate/label in the shared catalog (`shared/lib/catalog-marks.ts`), `U` = jump to next unsorted, `Ctrl/Cmd+Z` = undo. Shortcuts are **ignored while typing** in an `input`/`textarea`/`contentEditable`. One-finger swipe navigates when the photo is not zoomed (`useZoomPan`, 50 px threshold).
- **States**: start screen (pick-folder, recent projects), loading (spinner + progress text), viewer (image / video / decoding / preview-unavailable), all-sorted (success banner), error (`Banner` / `GlobalErrorBoundary`). Transient feedback is via the status-store toasts.
- **Design tokens**: `src/app/styles/` (`globals.css`, `tokens.css`) in OKLCH, light on `:root`, dark on `:root[data-theme="dark"]`, accent chosen with `data-accent`, a fixed radius scale (`--radius-xs` 4 px to `--radius-xl` 16 px). UI primitives are in-house components (Dialog, Tooltip, Menu, Select, Tabs, Switch, SegmentedControl and the swatch picker are built on Base UI `@base-ui/react`; the rest are small in-house components; no Radix/shadcn) with lucide icons. All user-facing text goes through i18next (English + Indonesian): strings live in `locales/{en,id}.json` next to the code that uses them, and `src/app/i18n` loads and registers them.
- **Accessibility**: aria-labels on nav/folder buttons, labelled radio groups for theme and language in Settings, full keyboard operation, and a focus-visible ring (`outline-ring/50`).

The UI is bilingual: English by default (the fallback; only an explicit choice in Settings is remembered), Indonesian as the second language, and `document.documentElement.lang` follows the chosen language. The code, comments, README, and this document are English.

---

## 12. Preview/decoding pipeline

Previewing is where most of the client-side compute lives. Standard raster formats and SVG render directly via `<img src=blob:>`; video renders in a `<video>` element when the browser can play it. The rest needs real decoding work: **RAW**, **HEIC, TIFF and JPEG 2000** stills (and JPEG XL where the browser lacks it), **video thumbnails**, **video metadata** and **videos the browser cannot play**.

### 12.0 The preparation window (`core/session/helpers/window.helpers.ts`)

The session tracks which way the user steps (`navDirection`: two steps back in a row, each within 600 ms, flip it) and
counts every move of the current photo (`navEpoch`). `navWindow(visible, current, direction, lookahead)` lists the photos
worth preparing, most urgent first: `[current, +1, -1, +2, +3]` forward, `[current, -1, +1, -2, -3]` backward, following
the filter. Three jobs use it: the image warm-up in `ContentViewer` (two decodes at a time, `warmUrls`), the metadata reader
and the RAW preview pump (one at a time). Each skips an item when `navEpoch` moved on since it was queued; a decode that
already started cannot be cancelled. Photos of 12 MP and up (`BIG_PHOTO_MP` in `EditorView`) look one ahead only: decoded
they are about 96 MB, Chrome keeps little decoded image data, and a longer window made the decodes compete with the one in
view. Outside the window `EditorView` revokes preview object URLs (`retainPhotoUrls`, keeping the filmstrip cells next to the
current photo, which show the same URL, and everything while the grid is open) and the session revokes RAW previews more
than 12 places from the photo in view. The photo in view has its own RAW decode lane next to the neighbours' lane. After a far
jump to a RAW the viewer shows its small thumbnail while the preview is made. Separate 480 px grid thumbnails for normal photos were tried and removed (they
janked a phone); the grid and filmstrip cells show the same preview URLs as the viewer, with a still skeleton (no shimmer) until the image paints. Numbers: [PERFORMANCE_REPORT_2026-12.md](PERFORMANCE_REPORT_2026-12.md); the benchmark is `scripts/bench/`.

### 12.1 RAW preview (`raw-decoder.ts`)

RAW, HEIC, TIFF and JPEG 2000 files are not previewable in `<img>`, so the session asks the `DecoderPort` to decode them on demand ([§12.2](#122-heic-tiff-jpeg-2000-and-jpeg-xl) covers the last three). It decodes the photo in view and then such photos around it (the window of `core/session/helpers/window.helpers.ts`), the quick preview only (for a RAW the embedded JPEG), one at a time and in the direction of travel; a result for a photo that left the window is revoked. The full decode (`decodeRaw(file, { full: true })`) runs only when the photo in view stayed put for 250 ms with a preview under 800 px (or none), or when the viewer asks once the user zooms past 1x (`requestFullRaw`). For RAW the strategy is **quality-first but reliability-biased**:

```mermaid
flowchart TD
    start["decodeRawImage(file, opts?)"] --> scan["Scan bytes for JPEG SOI markers (FF D8 FF)<br/>each candidate SOI → next SOI, cap 40MB"]
    scan --> rank["Rank candidates by the frame size in their JPEG header<br/>(sensor data without a readable frame is left out)"]
    rank --> pool["Worker pool (3): decode the widest candidate scaled by the browser,<br/>encode a JPEG ≤ 2048px (OffscreenCanvas)"]
    pool -->|"no worker or OffscreenCanvas"| main["same steps on the main thread"]
    main -->|"no candidate with a readable header"| slow["decode up to 6 largest spans, keep the widest"]
    pool --> sharp{"embedded preview<br/>width ≥ 800px?"}
    main --> sharp
    slow --> sharp
    sharp -->|"yes, or no full option"| done["blob URL + sharp flag"]
    sharp -->|"no, and full: true"| wide{"embedded JPEG<br/>wider than 2048px?"}
    wide -->|yes| reread["re-read it at ≤ 4096px"]
    wide -->|no| size{"file ≤ 80MB?"}
    size -->|yes| libraw["LibRaw engine: sensor data, half-size · AHD · sRGB,<br/>else LibRaw's thumbnail · 20s timeout"]
    size -->|no| fallback["use small embedded preview if any"]
    libraw --> checks["all-white check · dispose worker"]
    checks --> done
    reread --> done
    fallback --> done
    scan -->|none decodes| nullres["null → 'preview unavailable'"]
```

Constants: `MAX_FULL_DECODE_BYTES` = 80 MB, `SHARP_PREVIEW_MIN_WIDTH` = 800, `MAX_CANDIDATE_BYTES` = 40 MB (in `raw-embedded.ts`), `MAX_PREVIEW_DIM` = 2048, `MAX_FULL_DIM` = 4096, `RAW_THUMB_DIM` = 512, `LIBRAW_TIMEOUT_MS` = 20 000 (in `raw-decoder.ts`).

Robustness measures worth calling out:

- **LibRaw is NATA's own build** (`scripts/engines/libraw`, 0.22.1), compiled without `eval` or `new Function`, so it runs under the CSP. It settles its own replies; `raw-decoder.ts` disposes the instance when its worker fails.
- **DNG that LibRaw cannot read** (JPEG XL data, and GoPro `.gpr` with VC-5) is first expanded to an uncompressed DNG (`dng-expand.ts`, in a worker, 30 s limit; VC-5 with an RGGB or GBRG filter only). The original file is not touched.
- Every libraw call is wrapped in **`withTimeout`** (20 s); the decoded buffer is checked for an **all-white** failure signature; and the **worker is disposed** in a `finally` so decoding many RAWs doesn't accumulate workers.
- The session tracks decode state in plain sets (`rawDecodeQueue`, `rawPreviewKeys`, `failedRawDecodes`) so a file is decoded at most once and a prior failure is never retried in a loop (the viewer offers an explicit retry, `retryRawDecode`).
- The libraw path demosaics the sensor data and asks LibRaw for its thumbnail only when that fails. The filmstrip and grid get small previews (`decodeRawThumbnail`, longest side 512 px, the embedded JPEG, decoded by a second pool of 2 preview workers; a RAW without one goes through libraw, one at a time). Thumbnails are made in the background for every file that needs one, three at a time (`RAW_THUMB_CONCURRENCY`), photos on screen first, then those nearest the current one. True RAW dimensions (`getRawDimensions`) are those of the largest embedded JPEG; when a file has none, or one much smaller than the sensor image, LibRaw reads the sensor size from the file's metadata without decoding (files up to 256 MB).

### 12.2 HEIC, TIFF, JPEG 2000 and JPEG XL

- [`image-decoder.ts`](../src/app/platform/image-decoder.ts) runs `image-decode.worker.ts` in at most two workers. JPEG 2000 (hayro-jpeg2000) and JPEG XL (jxl-rs) are NATA's engines in [`app/platform/engines/`](../src/app/platform/engines); TIFF uses geotiff. Each is loaded only when such a file is met. Output is a JPEG: 2048 px, 4096 px on zoom, 512 px for thumbnails; an RGB colour profile (iPhone Display P3) is copied into it.
- HEIC: the browser's own decoding is tried first; else NATA's HEIF reader (`heif-*.ts`) takes the HEVC pictures out of the file and the device decodes them (WebCodecs), or the viewer says it cannot.
- JPEG XL uses the engine only in a browser that cannot show it.
- TIFF: 1-bit and fax (CCITT G3/G4), palette, 2 and 4-bit grey, 9 to 16-bit, 32-bit, signed and floating-point samples, CIELab and ICCLab, and CMYK through its ICC profile (the plain inverse of the inks without a usable one).
- Limits: files over 1 GB, pictures over 200 megapixels and decodes over 30 s get no preview. Refused: other TIFF colour interpretations, mismatched sample depths, 17 to 31-bit samples, pre-1993 LZW, YCbCr that is not JPEG data, several sub-byte samples per pixel in one plane, and JPEG 2000 colour spaces other than grey, RGB (YCC is converted) and CMYK.

### 12.3 Video: playback and metadata

- **Browser first.** A video is shown in a `<video>` element. NATA's own player takes over at once for containers no browser opens (AVI, WMV, FLV, MPEG/VOB, TS/MTS/M2TS, MXF), and otherwise when the element fails or shows no picture.
- **The engine** is FFmpeg's libraries (LGPL parts only), built by `scripts/engines/video`, one build without threads (3.3 MB), in module workers. It reads the file in slices, never whole. It opens the containers, reads the facts and decodes the free formats only ([ADR-15](DESIGN.md#adr-15--no-decoder-for-paid-codecs-the-device-decodes)).
- **Player** (`video-player.ts`, `video-stream.ts`): pictures are decoded with WebCodecs when the device takes the codec, else by the engine, and drawn on a canvas up to 1920 px on the long side. Sound (`video-sound.ts`) is decoded by the engine when it can, else by the device, and goes through Web Audio, whose clock leads. WebCodecs does not deinterlace: interlaced video is decoded and deinterlaced by the engine when it can, else the fields are blended by drawing at half size. A picture nothing can decode ends in "This device does not support this format" with the codec's name; with only the sound missing, the picture plays with a note. A worker that stays silent for 30 s ends playback with an error.
- **Metadata and thumbnails** (`video-info.ts`, up to two workers, ended after 5 s without work, 20 s limit per job): duration, coded size, frame rate, codecs, bitrate and container tags, for any codec. [`video-thumbnail.ts`](../src/app/platform/video-thumbnail.ts) lets the browser draw one frame (10 s limit); when it cannot, the worker takes one from the engine or the device's decoder.
- Nothing is converted: no file is written.

### 12.4 Lazy metadata extraction

Beyond the initial capture-date pass, full metadata is extracted **lazily** for the photos of the preparation window of [§12.0](#120-the-preparation-window-coresessionhelperswindowhelpersts) (the current photo, then the next ones in the direction of travel, one at a time), guarded by `metaQueue` so each key is processed once (a RAW gets one extra `deep` pass for its true dimensions), cached in `metadataCache`, mirrored into `metadataByKey` state for display, and **debounced-persisted** to the DB. `EditorView` merges the freshest lazily-extracted metadata into the current photo before handing it to `MetadataPanel` (`core/session/services/metadata.service.ts`).

---

## 13. Build & bundling

The build is **Vite 8 (rolldown)** with three library plugins plus small inline ones ([vite.config.ts](../vite.config.ts)):

- **`@vitejs/plugin-react`** — React 19 + fast refresh.
- **`@tailwindcss/vite`** — Tailwind CSS v4.
- **`vite-plugin-pwa`** (Workbox) — the offline service worker.
- **`classic-script`** (inline) — compiles `src/app/theme-init.ts` to a classic `/theme-init.js` (dev and build) that must run before first paint; a module script is deferred and the CSP forbids inline scripts.
- **`license-files`** (inline) — emits `LICENSE` and `NOTICE` next to the app; `build.license` writes `THIRD-PARTY-LICENSES.md`, and the plugin adds the license texts of the engines and the packages that only the workers bundle.
- **`mcpDevRoute`** (dev only, from `design-system/lib/mcp-dev-route.ts`) — serves the MCP package at `/mcp` from the dev server (built by `scripts/build-mcp.ts`).
- **Boot splash** — `index.html` ships an inline `<style>` and a static `.boot` block inside `#root`; React replaces it on first render, and `RouteLoading` (the `HydrateFallback`) renders the same markup through `BootSplash`, so the loading screen is continuous from first paint.
- **`preload-pages`** (inline) — the page chunks are lazy, so the plugin adds `<link rel="modulepreload">` for `WelcomePage`, `ProjectPage` and their imports to `index.html`; they download in parallel with the entry instead of after it runs. Same-origin, so no CSP change.

**Aliasing**: `@` → `src`. **Build script**: `bun check --no-script -b && vite build && bun scripts/build-mcp.ts` → `/app/dist` (the last step packs the MCP server as `dist/mcp`, served at `/mcp`; it is kept out of the precache). The entry chunk is split into `react`, `router` and `i18n` chunks. Output is **content-hashed** assets under `/assets/*` (immutable, cache-forever) plus non-hashed entry files (`index.html`, `sw.js`, manifest, icons) that must always revalidate — the static server enforces exactly this split (see [§14](#14-deployment-architecture)).

**PWA / service worker:**

- `registerType: "prompt"` — a new SW **waits** (no `skipWaiting`/`clientsClaim`) until the user presses **Reload** in `UpdateBanner`, which posts `SKIP_WAITING` and reloads that tab once on `controllerchange`. Other tabs keep their version. Reload is disabled while a project write is in flight (`usePendingSaves`).
- `injectRegister: false` — registration lives in `pwa.store.ts` using the native `navigator.serviceWorker` API (no `workbox-window` dependency, and **no inline `<script>`**, keeping the strict CSP intact). That store is the single owner of PWA state (waiting update, install event, installed flag); the offline-ready message goes through the existing toast store, which de-duplicates.
- Install: the `beforeinstallprompt` event is kept and used by the **Install app** button in Settings → About; browsers without it get a generic hint. The app never shows an install prompt on its own (the event is not `preventDefault`ed, so Chrome may show its own dismissible hint).
- Workbox precaches `js,css,html,wasm,svg,png,ico,woff2` (about 8.6 MB, engines included) with `maximumFileSizeToCacheInBytes = 10 MB` which covers the largest engine (video, 3.3 MB). The engines therefore download in the background once the service worker is registered and work offline, `cleanupOutdatedCaches`, and `navigateFallback: /index.html` (denied for `/assets/*`, `/mcp` and file-like paths, so a missing asset 404s). `public/screenshots/` and the MCP package (`mcp`) are excluded from the precache. There is no runtime caching: the app makes no network requests for data. Workers are built as ES modules so that each decoder can be loaded on demand.
- Manifest: `display: standalone`, theme/background `#1C1C1C`, 192 & 512 + maskable icons, four install-dialog screenshots (two wide, two narrow, WebP), `launch_handler: navigate-existing`, English name "NATA — Local Photo & Video Sorter". The screenshots are static files in `public/screenshots/`.

**Dependency hygiene** ([package.json](../package.json)): the browser bundle depends only on runtime libraries (React, `@base-ui/react`, `@tanstack/react-virtual`, exifreader, geotiff, i18next/react-i18next, react-router, zustand, lucide, small lodash utilities). The other decoders are vendored engines, not packages. Build tools — and the MCP server's `@modelcontextprotocol/sdk`, `ws` and `zod`, which `scripts/build-mcp.ts` bundles into `dist/mcp` — are in `devDependencies`, and `overrides` pin patched versions of dev/build-only transitive deps so `bun audit` is clean for both the full tree and `--prod`. See [SECURITY.md](SECURITY.md) for the audit findings.

Dev-time cross-origin isolation is provided by Vite's dev server headers (`COOP: same-origin`, `COEP: require-corp`), matching production.

---

## 14. Deployment architecture

The app deploys as a **single container** via `docker compose`. The runtime is an unprivileged nginx serving the compiled SPA. Its whole config is embedded in the [Dockerfile](../Dockerfile) (heredoc), so the container's deploy files are `Dockerfile` and `docker-compose.yml`. The build stage (bun) is the only stage with a toolchain. A second first-class target, Firebase Hosting, serves the same `dist` with the same header set from [`firebase.json`](../firebase.json) (kept identical to the nginx config; see [DEPLOYMENT.md](DEPLOYMENT.md)).

### 14.1 Multi-stage image

```mermaid
flowchart LR
    subgraph s1["Stage 1 · build (oven/bun:1.5.0-alpine)"]
        b2["bun install --frozen-lockfile"] --> b3["bun run --bun build → /app/dist"]
    end
    subgraph s2["Stage 2 · runtime (nginxinc/nginx-unprivileged:alpine)"]
        r1["/etc/nginx/conf.d/default.conf<br/>(heredoc in Dockerfile)"]
        r2["dist → /usr/share/nginx/html"]
        r3["non-root · EXPOSE 8080<br/>HEALTHCHECK wget /healthz"]
    end
    b3 -->|dist| r2
```

The build toolchain and frontend dependencies are **thrown away** — only nginx, its config, and the compiled SPA reach the runtime image. It runs as the unprivileged `nginx` user (the `nginx-unprivileged` base image), with its pid and temp files under `/tmp`.

### 14.2 The nginx config (in the Dockerfile)

Request handling:

```mermaid
flowchart TD
    req["Incoming request"] --> hdr["server-level add_header ... always:<br/>CSP + COOP/COEP/CORP + HSTS + nosniff + X-Frame-Options + Permissions-Policy"]
    hdr --> verb{"GET or HEAD?"}
    verb -->|no| m405["405 Method Not Allowed"]
    verb -->|yes| health{"= /healthz?"}
    health -->|yes| ok["200 'ok'"]
    health -->|no| ext{"has a file extension<br/>or under /assets/?"}
    ext -->|yes| file{"file exists?"}
    file -->|yes| serve["serve (gzip) · /assets/* → immutable, 1y · else no-cache"]
    file -->|no| m404["404 Not Found"]
    ext -->|no| spa["try_files → /index.html (no-cache)"]
```

Behaviors: correct MIME types for `.wasm` (`application/wasm`, from nginx's `mime.types`) and `.webmanifest` (`application/manifest+json`, set by an explicit `location`); hashed `/assets/*` cached immutably while HTML/`sw.js`/manifest always revalidate (so PWA updates ship immediately); `/.well-known/security.txt` is served as a normal file; a `/healthz` liveness probe; the MCP package at `/mcp` (always revalidated); SPA fallback that returns `index.html` for unknown **navigations** but a real **404** for missing assets (so the browser never parses `index.html` as JS/CSS/WASM); gzip compression (no brotli in stock nginx). `add_header` is declared once at server level and no `location` re-declares it, because nginx drops inherited headers as soon as a `location` sets its own; per-path `Cache-Control` therefore comes from a `$cache_control` map (declared without `always`, so a 404 never inherits `immutable`). There are no environment variables.

### 14.3 Response headers (verified live)

nginx sets a complete security-header set. The exact values are documented in [SECURITY.md](SECURITY.md); the load-bearing ones for the architecture are:

| Header | Value (summary) | Why the app needs it |
| --- | --- | --- |
| `Content-Security-Policy` | `default-src 'self'`; `script-src 'self' 'wasm-unsafe-eval'`; `img/media/connect` allow `blob:`/`data:`; `worker-src 'self' blob:`; `connect-src` also the loopback WebSocket of the opt-in MCP bridge (`ws://127.0.0.1:41174`, `ws://localhost:41174`); no remote origins | Locks the app to itself; allows WASM compilation and locally generated blob previews; **no** `'unsafe-inline'`/`'unsafe-eval'` for scripts |
| `Cross-Origin-Opener-Policy` | `same-origin` | Process-isolate the tab |
| `Cross-Origin-Embedder-Policy` | `require-corp` | Unlock `SharedArrayBuffer` for the WASM workers |
| `Cross-Origin-Resource-Policy` | `same-origin` | Complete cross-origin isolation |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` | Always sent; browsers only honour it over HTTPS (behind a TLS terminator) |
| `Permissions-Policy` | deny all powerful features; allow only self `fullscreen` + `picture-in-picture` | The media viewer is the only feature that needs a capability |

### 14.4 Compose hardening

[docker-compose.yml](../docker-compose.yml): `read_only` root filesystem + `tmpfs /tmp` (16 MB), `security_opt: no-new-privileges:true`, `cap_drop: ALL`, `deploy.resources.limits` (1 CPU / 128 MB, 32 MB reservation), a `/healthz` healthcheck (`wget --spider`), json-file log rotation (10 MB × 3), `restart: unless-stopped`, port `8080:8080`.

The same file also holds the **development tooling** under the Compose profile `development`, which a plain `docker compose up` never starts: SonarQube (`sonarqube`, bound to 127.0.0.1:9000), its scanner (`sonar-scanner`) and the SonarQube MCP server (`sonarqube-mcp`, 127.0.0.1:8081). They are driven by `bun run sonar:setup`, `sonar`, `sonar:export` and the files in [`sonarqube/`](../sonarqube) (`setup.sh`, `scan.sh`, `sonar-project.properties`, `export-issues.ts`, `README.md`); the token lives in the gitignored `sonarqube/.env`. None of it reaches the runtime image.

For **public HTTPS**, terminate TLS at the platform edge (Cloudflare, a load balancer, or an existing Caddy/Traefik) and forward to the container.

---

## 15. Directory structure

Layers, top to bottom: `src/features` and `src/shared` (view), `src/app` (adapter), `src/core` (engine). Details of the rules are in [§16](#16-layers-and-the-engine-srccore).

| Path | Role |
| --- | --- |
| [`src/app/main.tsx`](../src/app/main.tsx) | Bootstrap: i18n init, `registerPwa()`, `installApp()`, mount `StrictMode → App` |
| [`src/app/App.tsx`](../src/app/App.tsx) | `AppProviders` (`GlobalErrorBoundary → ThemeProvider → TooltipProvider`) around the React Router `RouterProvider`; routes come from `src/app/routes` (each feature's `routes.ts` is discovered by glob) |
| [`src/app/routes/`](../src/app/routes) | `routes.tsx` (`createAppRoutes`: the route tree under `MainLayout`), `feature-routes.ts` + `route-discovery.ts` (glob and validate each `src/features/*/routes.ts`), `route-fallbacks.tsx` (loading, error, not found); `SessionLayout` (one session for every `session: true` route, the AI agent bridge, the error banner), `session-context.ts` and `with-session.tsx` give such a page its open project |
| [`src/app/binding/useSessionFacade.ts`](../src/app/binding/useSessionFacade.ts) | The React binding: one session per mounted page, `useSyncExternalStore`, picker, drop, window focus, haptics, blob-URL events |
| [`src/app/session/`](../src/app/session) | `install.ts` (`installApp()`: browser ports + `configureCore`) and `notices.ts` (engine notice or `CoreError` → translated toast) |
| [`src/app/platform/`](../src/app/platform) | The browser's ports: `browser.ts` (`localStorage` as `KeyValuePort`), `recents.ts` (IndexedDB `RecordStorePort`), `decoder.ts` (`DecoderPort`) with `raw-decoder.ts`, `raw-embedded.ts` and `raw-preview.worker.ts` (RAW), `dng-expand.ts` (DNG LibRaw cannot read), `image-decoder.ts` and `image-decode.worker.ts` with the HEIC, TIFF, JPEG 2000 and JPEG XL decoders, the `video-*.ts` modules (thumbnail, facts, player, worker), `engines/` (the vendored WebAssembly decoders), `worker-pool.ts`, `folder-picker.ts` (picker and dropped folder) |
| `src/app/layouts/`, `src/app/providers/`, `src/app/errors/`, `src/app/theme-init.ts` | Shell (`MainLayout`, `Navbar`, `ProjectMenu`; the Settings dialog is the `settings` feature), providers (`AppProviders`), `GlobalErrorBoundary`, and the classic script that sets the theme before first paint |
| `src/app/i18n/`, `src/app/config/i18n.config.ts` | i18next setup: options in the config, and the orchestrator that globs every `src/**/locales/<lang>.json` (file name = language) and registers it. Non-React code imports `t` from `i18next` |
| [`src/core/session/`](../src/core/session) | **Session** (headless): `services/session.service.ts` composes the topic services (`notice`, `project-open`, `project-scan`, `project-lifecycle`, `catalog-sync`, `catalog-moves`, `collection-sync`, `collection-apply`, `raw-preview`, `raw-queue`, `raw-thumbnails`, `marks`, `folders`, `assign`, `undo`, `navigation`, `selection`, `filter`, `metadata`) and exports `createSession()`; `helpers/` (vanilla store with `watch`, runtime object, selectors, filter, navigation window, RAW helpers, initial state), `constants/`, `types/` |
| [`src/core/project/`](../src/core/project) | Project engine, the base domain model (depends only on `ports` and `media`): `constants/`, `types/` (`PhotoFile`, `SortFolder`, ...), `helpers/` (colours), `services/` (audit log) and `stores/` (save tracking) |
| [`src/core/db/`](../src/core/db) | Database engine: `.nata-sort-db.json` (single-writer chain, load-time sanitization) and the read-only reader of the RONA/KALA databases |
| [`src/core/catalog/`](../src/core/catalog) | Catalog engine: the shared catalog `.creative-suite.json` (validation, merge, fingerprint, marks, matching, tracking moved files) |
| [`src/core/collections/`](../src/core/collections) | Collections engine: each sort folder as a collection of the shared catalog |
| [`src/core/files/`](../src/core/files) | Files engine: unique names, write, move, assign, clear a sort folder |
| [`src/core/folders/`](../src/core/folders) | Folders engine: sort-folder name and shortcut validation |
| [`src/core/recent/`](../src/core/recent) | Recent engine: the recent-projects list for the start screen |
| [`src/core/media/`](../src/core/media) | Media engine: `constants/` + `helpers/` (format registry, `isSupportedImage`/`isPreviewable`/`getFileFormatInfo`, capture-date parsing, `megapixelsFrom`), `services/metadata.service.ts` (EXIF and video facts), `types/` |
| [`src/core/ports/`](../src/core/ports) | Ports and notices: `types/` (`FolderPort`/`FileHandlePort`, `KeyValuePort`, `RecordStorePort`, `DecoderPort`, `Notice`), `helpers/` (`CoreError`, `memoryKeyValue`, the default config), `stores/core-config.store.ts` (`configureCore`, `coreConfig`, `notify`) |
| `src/features/<module>/` | One folder per feature module (table in [§16](#16-layers-and-the-engine-srccore)): `project` (`pages/ProjectPage.tsx`, takes `session` by props, and `routes.ts`), `welcome` (`pages/WelcomePage.tsx` and `routes.ts`), `editor` (`EditorView`), `viewer` (`ContentViewer`, `useZoomPan`), `gallery`, `catalog`, `folders`, `inspector`, `mcp-bridge` (`AgentBridge`, the browser side of the MCP bridge), `shortcuts-help`, `settings`, `suite-workflow`, `media` (UI formatters). Each has `index.ts`, `README.md`, kind folders, `tests/` and (except `media`) `locales/`; `project` and `welcome` also have `pages/` and `routes.ts` |
| `src/shared/components/` | `ui/`: in-house primitives (accordion, action-bar, badge, banner, button, canvas-toolbar, catalog-marks, color-picker, confirm-dialog, dialog, dropdown-menu, empty-state, error-banner, input, kbd, panel-section, progress, scroll-area, segmented-control, select, selection-bar, shortcut-help, spinner, swatch-picker, switch, tabs, tooltip, …; Dialog, Tooltip, Menu, Select, Tabs, Switch, SegmentedControl and the swatch picker use Base UI); `brand/` (`BootSplash`, `NataMark`) and `feedback/` (`StatusIndicator`, `ActivityIndicator`, `UpdateBanner`) next to it; `theme-provider.tsx` |
| [`src/shared/stores/`](../src/shared/stores) | Small Zustand stores: `status` (toasts, max 3, auto-expire, React-free helpers), `project`, `view-mode`, `pwa`, `mcp`, `settings-dialog`, `shortcut-hints` |
| [`src/shared/lib/`](../src/shared/lib) | `cn()` in `utils.ts`, `photo-url.ts` (`photoUrl()`, the 400-URL LRU), `catalog-marks.ts`, `app-config.ts`, `activity.ts` / `useActivity.ts` / `usePendingSaves.ts`, `useMediaQuery.ts`, `haptics.ts`, `route-state.ts` (start-screen hand-over), `project-picker.ts`, `mcp-bridge-protocol.ts`, … (with `types/`: `file-system.types.ts` (`FileSystemHook`), `route.types.ts` (`FeatureRoute`)) |
| `**/locales/{en,id}.json` | Flat, dot-namespaced strings, one folder per segment that uses them (e.g. `features/viewer/locales`); a key shared by several layers lives in the lowest one |
| `src/app/styles/` | `globals.css` and `tokens.css`: OKLCH design tokens (light `:root` / dark `:root[data-theme="dark"]`), fixed radius scale |
| [`mcp/`](../mcp) | The MCP server (`server.ts`, `bridge.ts`, `confirm.ts`, `errors.ts`, `tools/{register,read,sort,schemas,context}.ts`, `tests/`); `node-folder.ts` and `disk.ts` are its "no tab" mode over the engine ([§7.5](#75-the-ai-agent-mcp-bridge)). Packed by `scripts/build-mcp.ts` into `dist/mcp` |
| [`scripts/`](../scripts) | `check-architecture.ts`, `check-structure.ts` (+ `structure-rules.ts`, `structure-core.ts`, `structure-feature.ts`, `source-scan.ts`), `check-contrast.ts`, `check-tokens.ts` (+ `token-literals-baseline.json`), `check-coverage.ts` (+ `coverage-baseline.json`), their guard tests (`*.test.ts`), `build-mcp.ts`, `bench/` (viewer benchmark, see [PERFORMANCE_REPORT_2026-12.md](PERFORMANCE_REPORT_2026-12.md)) |
| [`oxlint/`](../oxlint) | The custom oxlint plugin: `plugin.ts` (`nata/require-jsdoc`, `nata/check-param-names`) and `structure.ts` (`nata/structure`); the config is `.oxlintrc.json` |
| [`design-system/`](../design-system) | The suite design system copied from the workspace root (tokens, components, foundations, the MCP bridge protocol in `lib/`); do not edit here, `sync-manifest.json` records what was copied |
| [`sonarqube/`](../sonarqube) | Dev-only static analysis (SonarQube under the Compose profile `development`): setup, scan and export scripts, `sonar-project.properties` |
| `src/test/` | Shared test setup preloaded by `bunfig.toml` (`vite-syntax.ts`, `dom-setup.ts`, `setup.ts`: happy-dom, jest-dom matchers) and shared fakes and helpers (fake file systems, IndexedDB, e2e helpers) |
| `src/types/` | Ambient declarations (`vite-env.d.ts`) |
| [`vite.config.ts`](../vite.config.ts) | Vite + React + Tailwind + PWA config, `@`→`src` alias, dev COOP/COEP |
| [`Dockerfile`](../Dockerfile) | Two-stage build (`oven/bun:1.5.0-alpine` → unprivileged nginx) with the nginx config embedded |
| [`docker-compose.yml`](../docker-compose.yml) | Single-container deployment + hardening (plus the `development` profile for SonarQube) |
| [`firebase.json`](../firebase.json) | Firebase Hosting target with the same headers |

---

## 16. Layers and the engine (`src/core`)

Three layers, one-way imports: **view** (`src/features`, `src/shared`: UI only), **adapter** (`src/app`: wires the browser platform, turns engine notices and error codes into text and toasts, binds the session state to components) and **engine** (`src/core`: pure TypeScript, no React, no DOM, no translations).

Rules, enforced by `bun run check` (`scripts/check-architecture.ts`, `scripts/check-structure.ts`, `bun run lint` with oxlint, and `tsconfig.core.json`, a project with no DOM library, so naming `document` or `KeyboardEvent` in the engine does not compile):

- `core` imports nothing outside `core` except pure packages; no React, `zustand` (only `zustand/vanilla`), `i18next`, toasts or stores; no `window`, `localStorage` or `indexedDB` (go through a port).
- Code outside `core` imports an engine through its door only: `@/core/<engine>` for `ports`, `project`, `catalog`, `collections`, `db`, `files`, `folders`, `recent`, `media`, `session` (each folder's `index.ts`). Engines depend one way (by their imports today; `check:architecture` enforces the door and the cycles, not this order): `ports` at the bottom, then `media`, then `project`, then `catalog`/`files`/`folders`/`recent`, then `collections`, then `db`, and `session` on top of them all.
- `shared` imports neither `features` nor `app`; a feature never imports `app`; a feature reaches another feature only through that feature's `index.ts`; runtime import cycles fail the check.
- The engine reaches the platform through **ports** (`core/ports`): `FolderPort` (a folder on disk; the browser's File System Access handle fits it as it is), `KeyValuePort`, `RecordStorePort` (recent projects) and `DecoderPort` (RAW). The app hands them over once with `configureCore` (`app/session/install.ts`, `app/platform/browser.ts`).
- The engine says things with a **code**, not text: `notify({ kind, code, params, icon })` and `throw new CoreError(code, params)`; `code` is the i18n key. The adapter (`app/session/notices.ts`) translates.
- The engine's `createSession()` holds the whole sorter session: state (immutable objects), `subscribe`, `actions`, `subscribeEvents` (haptics, blob-URL revocation) and `dispose`. `useSessionFacade` is its only React binding; `ProjectPage` (`features/project`) receives the result as the `session` prop.
- `features/*` is UI only; `useFileSystem` and a `save` store no longer exist (`project.store` stays, for the top bar's project menu and the animated close request; the pending-save count comes from `core/project/stores/saves.store.ts`).
- The Node side: `mcp/node-folder.ts` is a `FolderPort` over `node:fs`, so the MCP server's "no tab" mode (`mcp/disk.ts`) writes the shared catalog and the audit log with the same engine code as the tab (`core/catalog`, `core/project/services/audit.service.ts`).
- Every relative import in `src/core` carries its explicit `.ts` extension (a barrel is imported as `../helpers/index.ts`), so `node mcp/server.ts` (type stripping) can run the core files `mcp/` reaches; `check:structure` enforces it; the packed server (`dist/mcp`, Node ≥ 24) is bundled, and `ws` is its one runtime dependency.
- Typecheck is `bun check --no-script -b` over four projects (`tsconfig.app.json`, `tsconfig.node.json`, `tsconfig.mcp.json`, `tsconfig.core.json`).
- `bun run check` runs lint, the typecheck, `check:architecture`, `check:structure`, `check:contrast`, `check:tokens` and `test:guards` (the tests of the check scripts themselves); tests are `bun test --parallel` over `src` and `mcp` (happy-dom, setup in `src/test/`), end-to-end tests run with Playwright (`bun run test:e2e`), and `test:coverage` + `check:coverage` (run apart from `check`) hold every area at 100 % (`scripts/coverage-baseline.json`). See [TDD.md](TDD.md).


### Folder structure of `src/core`

`src/core` follows the "Structure Base Code Project Frontend ReactJS" rules (section 4.1 and the testing pyramid), checked by `bun run check:structure` (`scripts/check-structure.ts`) and the oxlint rule `nata/structure` (`oxlint/structure.ts`), both part of `bun run check`:

- **One folder per kind, one file per topic.** `constants/<topic>.constants.ts` (UPPER_SNAKE values), `types/<topic>.types.ts` (every `interface` and `type`), `helpers/<topic>.helpers.ts` (pure functions), `schemas/`, `services/<topic>.service.ts` (logic and I/O), `stores/<topic>.store.ts` (module state). A module root (an engine, such as `catalog`) holds only `index.ts`, these folders, `tests/` and sub-modules.
- **Barrels.** Every folder has an `index.ts` with explicit re-exports (no `export *`). Another folder is imported through its barrel (`../helpers/index.ts`), siblings directly (`./a.helpers.ts`), always with the explicit `.ts` extension. The engine's `index.ts` is its door and keeps the public API.
- **Layers.** Imports point down: `constants`/`types` < `helpers` < `schemas`/`services` < `stores`. A service that needs state held by a store gets it through a parameter or the store takes the workflow; state shared inside the session lives in a `SessionRuntime` object created by a helper.
- **Size.** At most 300 lines per file.
- **Tests.** `tests/unit-test/<kind>/` (what is under test: `helpers`, `services`, `stores`), `tests/integration-test/` (several modules together, e.g. `core/tests/integration-test/headless.test.ts`), `tests/fixtures/` and `tests/mocks/` for data and fakes. End-to-end tests stay in the features' `e2e-test/` folders (Playwright).

#### Folder structure of feature modules

Every `src/features/<module>` follows the same checks (`SCOPES = ["core", "features"]`), with the React rules added:

- **Module root.** Only `index.ts` (narrow public API, explicit names), `routes.ts` (when the module owns routes), `README.md`, the kind folders, `components/`, `pages/`, `locales/` and `tests/`.
- **Kind folders** (`constants`, `types`, `helpers`, `schemas`, `services`, `contexts`, `stores`, `hooks`) are flat, hold one suffixed file per topic (hooks: `useXxx.ts`), have a barrel and are never empty. Every `interface`/`type` (props included) lives in `types/`, UPPER_SNAKE constants in `constants/`, hooks in `hooks/`.
- **Components.** A plain component is `components/Name.tsx`. One with companions gets `components/Name/{Name.tsx, index.ts, components/, hooks/, types/, helpers/, constants/, tests/}`, checked like a mini-module; its `index.ts` exports only the component and its props type.
- **Pages.** `pages/NamePage.tsx`, no barrel, at most 120 lines, and no `useEffect/useState/useReducer/useMemo/useCallback/useRef/useLayoutEffect` call: a page calls one view-model hook from `hooks/` (the oxlint rule `nata/structure` checks the calls). `routes.ts` imports pages with `import("./pages/NamePage")`.
- **Barrels and imports.** Barrels use explicit re-exports. Siblings are imported directly, other folders through their barrel (`../helpers`), without file extensions. Another module only through `@/features/<module>`, an engine only through `@/core/<engine>`, `@/shared/...` by any path, `@/app/...` never.
- **Layers.** `constants`, `types` < `helpers` < `schemas`, `services` < `contexts`, `stores` < `hooks` < `components` < `pages`; imports point down. The first five folders must not import `react`, `react-dom`, `react-router`, `react-i18next` or `zustand` (type-only imports are allowed in `types/`).
- **Size.** At most 300 lines per file, 120 for a page.
- **Tests.** `tests/unit-test/<kind>/` (kind = the folder under test, `components` and `pages` included), `tests/integration-test/`, `tests/e2e-test/*.spec.ts` (Playwright, one spec per user journey; shared e2e helpers live in `src/test/`), `tests/fixtures/`, `tests/mocks/`. A component folder may hold its own `tests/` with the same layout.

**Pending list.** `PENDING` (exported by `scripts/check-structure.ts` and `oxlint/structure.ts`) names the feature modules that are exempt until they are restructured. It is empty now: every module under `src/features` passes. When a module is added, it must pass at once. `src/shared` and `src/app` are not yet moved to these rules (PENDING: add them to `SCOPES` when restructured).

#### Feature modules

`src/features/sorter` is gone. It was split into modules that follow the rules above and are checked by `check:structure` and `nata/structure`. `/` belongs to `welcome` (`WelcomePage`) and `/project/:projectId?` to `project` (`ProjectPage`). Both routes are `screen: "sorter"` and `session: true`: the app groups every session route under one `SessionLayout`, so the one session (and the AI agent bridge and the error banner) stays mounted while the URL moves between the pages, and the page swap has no enter animation. The start screen hands the project over with the `fromWelcome` history state (`shared/lib/route-state.ts`), and `ProjectPage` lets the start screen lift away over the workspace. Helpers shared by several modules live in `src/shared` (`lib/photo-url.ts`, `lib/catalog-marks.ts`, `lib/project-picker.ts`, `types/file-system.types.ts` for the `FileSystemHook` contract, `components/ui/{folder-dot,icon-group,github-link}.tsx`); the Settings dialog and the "Suite workflow" dialog (the latter opened from Settings) are the `settings` and `suite-workflow` modules.

| Module | Role | Public API (`index.ts`) |
| --- | --- | --- |
| `welcome` | Owns `/`: start screen, recent projects, "resume project" | `WelcomeView`, `ResumeProject`, `RenameProjectDialog` (route in `routes.ts`) |
| `project` | Owns `/project/:projectId?`: the workspace page, URL and session in step, resume, leave guards | none (routes only, `routes.ts`) |
| `editor` | The workspace once a folder is open: layout, keys, status and action bars | `EditorView` |
| `viewer` | The big photo: zoom, pan, swipe, loupe, single-view keys | `ContentViewer` |
| `gallery` | Virtualized grid and filmstrip | `GridView`, `Filmstrip` |
| `catalog` | Marks, filter menu, shared-catalog dialogs and banners | `CatalogPanel`, `MarksBar`, `FilterPopover`, `CatalogAmbiguityDialog`, `CatalogDamageBanner`, `CollectionSyncDialog` |
| `folders` | Sort-folder panel: shortcuts, colours, copy/cut | `FolderManager` |
| `inspector` | Read-only side panels | `MetadataPanel`, `OperationLog`, `Stats` |
| `mcp-bridge` | The tab's end of the MCP bridge (AI agent) | `AgentBridge` |
| `shortcuts-help` | Shortcut guide and legend | `ShortcutsList`, `ShortcutHelp` |
| `settings` | Help and settings buttons, Settings dialog (About, Appearance, Shortcuts, MCP, Changelog) | `SettingsDialog` |
| `suite-workflow` | The "Suite workflow" dialog | `SuiteWorkflowDialog` |
| `media` | UI formatters for size, date, duration, bitrate | `formatFileSize`, `formatDate`, `formatDay`, `formatTimestamp`, `formatDuration`, `formatBitrate`, type `PhotoMetadata` |

Each module's `README.md` lists its dependencies, tests and how to remove it.

Run `bun run check:structure` (placement, imports, layers, size, tests), `bun run lint` (the oxlint rule), and `bun run test:guards` (their own tests, built on temporary trees).

## 17. Related documents

- [SECURITY.md](SECURITY.md) — threat model, CSP/cross-origin isolation, dependency audit, DB sanitization, container hardening.
- [TDD.md](TDD.md) — test strategy and design decisions.
- [README.md](../README.md) · [CHANGELOG.md](../CHANGELOG.md) — user-facing overview and version history.
