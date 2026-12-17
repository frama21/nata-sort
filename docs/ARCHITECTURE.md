# System Architecture

The end-to-end design of **NATA** — a 100% client-side photo & video sorter that runs entirely in a Chromium browser, backed by a single hardened static-file container for delivery.

Version 2.8.3 · Last audited against the code 2026-12-13 · Status: Living document

> **Guiding principles.** This document and the codebase follow six code principles — **Clean Code**, **YAGNI**, **DRY**, **KISS**, **Semantic** naming/HTML, and **A11y** (accessibility). The architecture embodies them as a single-view, backend-free design (YAGNI/KISS), one controller hook plus one status store with no duplicated state (DRY), and clear module boundaries with meaningful names (Clean Code/Semantic). Full definitions: **[PRINCIPLES.md](PRINCIPLES.md)**.

---

## 1. Overview & guiding principles

NATA is a **single-page application (SPA)** that reads, previews, orders, and re-files the user's local photos and videos **without ever uploading them**. All file access happens through the browser's [File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_Access_API) (`window.showDirectoryPicker`); all decoding, metadata extraction, and sorting logic runs on the user's own machine. The only server involved is a tiny static-file host that ships the compiled bundle — it never sees a single photo.

The architecture is shaped by a handful of non-negotiable principles.

| Principle | How it is realized |
| --- | --- |
| **Local-first, zero egress** | No backend API, no telemetry, no analytics, no network calls after the initial asset load. `connect-src` in the CSP is restricted to `'self' blob: data:` plus the loopback WebSocket of the opt-in AI-agent (MCP) bridge (`ws://127.0.0.1:41174`, `ws://localhost:41174`). Files are read from and written to the user's chosen directory via native handles. |
| **The browser is the runtime** | Heavy work (RAW demosaicing, video probing, EXIF parsing) is done in-page with WASM. Cross-origin isolation (COOP+COEP+CORP) is enabled so `SharedArrayBuffer` is available to the WASM workers. |
| **Single source of truth per concern** | Durable project state lives in one JSON file inside the opened folder; live application state lives in one controller hook; transient UI toasts live in one Zustand store. |
| **Fail safe, never destructive** | Copy is the default mode; collisions never overwrite (a `_1`, `_2`, … suffix is appended); every sort is undoable; a corrupt/incompatible database is reset with a visible warning rather than trusted. |
| **Minimal, hardened delivery** | One container, one nginx process, GET/HEAD only, strict CSP, non-root user, read-only root filesystem. See [SECURITY.md](SECURITY.md) and [§13](#13-deployment-architecture). |
| **Chromium-only, by necessity** | The File System Access API is unavailable in Firefox/Safari, so the app requires a Chromium-based browser (Chrome/Edge/Opera) and detects/handles its absence gracefully. |

The codebase is deliberately **thin and layered**: a presentational React tree at the top, one controller hook that owns all orchestration in the middle, and a set of stateless services (persistence, metadata, RAW decoding) at the bottom. Routing is a small React Router setup (the sorter page lives at `/` and `/project/:projectId`), there is no global client-state framework beyond a small toast store, and no server-side application logic.

---

## 2. System context

```mermaid
graph TB
    user([User])

    subgraph browser["Chromium browser (Chrome / Edge / Opera)"]
        direction TB
        spa["NATA SPA<br/>React 19 + TypeScript"]
        wasm["WASM workers<br/>libraw-wasm · mediainfo.js"]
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

The `src` tree is organized by responsibility: an entry point, an app shell with discovered routes, the sorter page and its controller hook, stateless services, pure config/lib helpers, small Zustand stores, and shared types.

```mermaid
graph TD
    main["main.tsx<br/>bootstrap + SW register"]
    App["App.tsx + SorterPage<br/>router, providers, view composition"]
    hook["core/session/session.ts<br/>CONTROLLER (~1,580 LOC)"]

    subgraph services["services/ (stateless)"]
        db["project-db.service.ts<br/>persistence"]
        exif["metadata.ts<br/>metadata + date parsing"]
        raw["raw-decoder.ts<br/>RAW preview pipeline"]
    end

    subgraph libcfg["config / lib / stores / types"]
        fmt["media/config/file-formats.ts<br/>format registry"]
        safe["utils/folder-name.ts<br/>folder-name validation"]
        utils["lib/utils.ts<br/>cn()"]
        store["shared/stores/*.store.ts<br/>small Zustand stores"]
        types["features/*/types<br/>domain types"]
    end

    subgraph ui["components/"]
        viewer["ContentViewer"]
        folders["FolderManager"]
        meta["MetadataPanel"]
        log["OperationLog"]
        stats["Stats"]
        progress["ProgressBar"]
        mobile["MobileActionBar"]
        navbar["app/Navbar + StatusIndicator"]
        theme["ThemeProvider / ThemeMode / ErrorBoundary"]
        prim["shared/components/ui/* (in-house primitives)"]
    end

    main --> App
    App --> hook
    App --> ui
    hook --> db
    hook --> exif
    hook --> raw
    hook --> fmt
    hook --> safe
    hook --> store
    hook --> types
    raw --> types
    exif --> fmt
    db --> store
    viewer --> store
    ui --> prim

    classDef ctrl fill:#0b3d2e,stroke:#34d399,color:#e5e7eb;
    class hook ctrl;
```

**Reading the graph.** `SorterPage` (the route's page; `App.tsx` only mounts the providers and the router) receives one `session` prop (built by `useSessionFacade()` in `src/app/binding` and handed over by the route wrapper `SessionBound`) and passes slices of the returned state and callbacks down to presentational components as props. The session is the only module that touches the services; the components never call `project-db.service.ts`/`exifService`/`rawDecoder` directly. The `statusStore` is the one exception to the top-down data flow: it is a side channel that both the hook and `project-db.service.ts` write to (via the `addStatus`/`clearStatus` helpers), and `StatusIndicator` reads from.

---

## 4. Runtime React tree

`src/app/main.tsx` calls `registerPwa()` ([`pwa.store.ts`](../src/shared/stores/pwa.store.ts)), which registers the generated service worker (`/sw.js`) after the page has loaded, then mounts the tree:

```mermaid
graph TD
    root["createRoot(#root)"]
    strict["React.StrictMode"]
    eb["GlobalErrorBoundary"]
    tp["ThemeProvider<br/>defaultTheme=dark · storageKey=nata-sort-theme"]
    app["App (RouterProvider → SorterPage)"]

    root --> strict --> eb --> tp --> app

    app --> navbar["Navbar (+ StatusIndicator, ThemeMode)"]
    app --> empty["Empty state (pick folder)"]
    app --> pv["ProgressBar"]
    app --> cv["ContentViewer"]
    app --> fm["FolderManager"]
    app --> mp["MetadataPanel"]
    app --> ol["OperationLog"]
    app --> st["Stats"]
    app --> mab["MobileActionBar"]
```

- **`StrictMode`** double-invokes effects in development; the controller's effects are written to tolerate this (idempotent decode/metadata queues guarded by `Set` refs, and blob-URL revocation on cleanup).
- **`GlobalErrorBoundary`** catches render-time exceptions and shows a recoverable error UI instead of a blank page.
- **`ThemeProvider`** manages the light/dark/system theme (default dark, persisted under `localStorage["nata-sort-theme"]`), toggling the `.dark` class that drives the OKLCH design tokens in `globals.css`.
- **`SorterPage`** renders one of two macro-states: the **empty state** (a single "Choose Photo Folder" call to action) when `photos.length === 0`, or the **workspace** (12-column desktop grid / stacked mobile layout with the fixed bottom `MobileActionBar`) once a folder is loaded.

---

## 5. State management

NATA keeps three distinct kinds of state, each in exactly one place. Understanding the split is the key to the whole app.

### 5.1 The three state homes

| State kind | Home | Lifetime | Examples |
| --- | --- | --- | --- |
| **Live application state** | [`useSessionFacade`](../src/core/session/session.ts) hook (React state + refs) | The mounted session | `photos`, `currentIndex`, `folders`, `sortedPhotos`, `moveMode`, `operations`, `undoStack`, `rawPreviewUrls`, `metadataByKey` |
| **Open-project flag (top bar)** | [`useProjectStore`](../src/shared/stores/project.store.ts) (Zustand): project name + `close` callback, set by `SorterPage` while a project is open | While a project is open | Lets the navbar show "Close project" without owning the session |
| **Recent projects** | [`recent-projects.ts`](../src/core/project/recent/recent-projects.ts) (IndexedDB, directory handles) | Across reloads, per browser profile | Start-screen list; separate from the project DB |
| **Transient UI feedback** | [`status.store.ts`](../src/shared/stores/status.store.ts) (Zustand) | Seconds (auto-expires) | Toasts (icon `folder`) and, for file activity (icon `file`/`db`), the top bar `ActivityIndicator`; `save.store` counts in-flight user-visible project writes ("Saving…") and `shared/lib/activity.ts` derives the phase (failed > loading > saving > saved) |
| **Durable project state** | `.nata-sort-db.json` (on disk, via [`project-db.service.ts`](../src/core/project/db/project-db.service.ts)) | Across reloads/sessions | Folders, per-file sort mapping, mode, `currentIndex`, operation log, metadata cache, stats |

The **session** (`createSession()` in [src/core/session/session.ts](../src/core/session/session.ts), ~1,580 lines, framework-free) is the controller in an MVC-ish sense: `SorterPage` and its children are the view, the engine's services (`core/project`, `core/media`) are the model/IO layer, and the session wires them together and owns all mutable session state (immutable state objects, `subscribe`, actions, events). `useSessionFacade` in `src/app/binding` is the only React part: it creates one session per mounted page, reads its state with `useSyncExternalStore` and returns the flat `FileSystemHook` object the UI consumes. See [§16](#16-the-engine-srccore) for the layers.

### 5.2 Why Zustand only for small UI state

The Zustand stores in `src/shared/stores` (status, save, project, view mode, PWA, MCP, settings dialog, shortcut hints) stay small. The status store is the oldest of them. It exists so that **non-React code** (the services, and async handlers inside the hook) can push a toast without prop-drilling a setter. It exposes plain function helpers — `addStatus`, `removeStatus`, `clearStatus` — that call `useStatusStore.getState()` under the hood, so `project-db.service.ts` can report a failed save (`toast.dbSaveFailed`) without importing React. Activity successes clear after `SUCCESS_MS` (3 s); failures stay as dismissible toasts. Everything else — the actual sorting model — lives in the hook, not in Zustand, because it is tightly coupled to file handles and effects that belong to the component lifecycle.

### 5.3 State and coordination inside the session

The session draws a careful line between **state** (what the UI renders; every change notifies subscribers once per tick) and **coordination data** the UI never reads, kept in plain variables inside `createSession` (nothing to re-render). Effects of the old hook became explicit steps in the action that changes a value, or `watch(deps, run)` watchers that run after a state change (lazy metadata, RAW decode and thumbnails, folder collections).

| Held in **state** (drives render) | Held in **closure variables** (no notification) |
| --- | --- |
| `photos`, `currentIndex`, `folders`, `sortedPhotos` | the opened directory handle and the map of folder handles |
| `moveMode`, `operations`, `undoStack` | the RAW decode queues and the sets of keys already decoded or failed |
| `isLoading`, `error`, `isDecodingRaw` | the in-flight metadata keys and the mutable metadata cache persisted to disk |
| `rawPreviewUrls`, `rawThumbUrls`, `metadataByKey` | catalog revision, folder-collection snapshots and flags |

Directory **handles are never stored in state and never persisted**: they are non-serializable and session-scoped, so they live in closure variables and are re-acquired on each folder open. This is also why `SortOperation` and the on-disk schema hold *no* handles (see [§10](#10-persistence-architecture)).

The binding returns a flat `FileSystemHook` ([`features/sorter/types/file-system.types.ts`](../src/features/sorter/types/file-system.types.ts)): the state slices plus the actions (`loadDirectory`, `addFolder`, `assignPhotoToFolder`, `undoLastOperation`, `navigatePhoto`, …) and a few selectors (`getCurrentPhoto`, `getCurrentFolder`, `getOperationStats`). The route wrapper `SessionBound` (`src/app/routes`) passes it to `SorterPage` as the `session` prop.

--- | --- |
| `photos`, `currentIndex`, `folders`, `sortedPhotos` | `rootDirHandleRef` — the opened directory handle |
| `moveMode`, `operations`, `undoStack` | `folderDirHandlesRef` — `Map<folderId, dirHandle>` |
| `isLoading`, `error`, `isDecodingRaw` | `rawDecodeQueueRef`, `rawPreviewKeysRef`, `failedRawDecodesRef` — RAW decode coordination sets |
| `rawPreviewUrls` (`Map`), `metadataByKey` (`Map`) | `metaQueueRef` — in-flight metadata keys |
| — | `metadataCacheRef` — the mutable metadata cache persisted to disk |
| — | `isInitializedRef` — one-time init guard |

Directory **handles are never stored in React state and never persisted** — they are non-serializable and session-scoped, so they live in refs and are re-acquired on each folder open. This is also why `SortOperation` and the on-disk schema hold *no* handles (see [§10](#10-persistence-architecture)).

The hook returns a flat `FileSystemHook` interface — the state slices plus the action callbacks (`loadDirectory`, `addFolder`, `assignPhotoToFolder`, `undoLastOperation`, `navigatePhoto`, …) and a few selectors (`getCurrentPhoto`, `getCurrentFolder`, `getOperationStats`). `App` composes these into props for the view.

---

## 6. Primary data-flow sequences

### 6.1 Open folder & scan

```mermaid
sequenceDiagram
    actor U as User
    participant A as App
    participant H as useSessionFacade
    participant FS as File System Access API
    participant DB as project-db.service
    participant EX as metadata.service

    U->>A: click "Choose Photo Folder"
    A->>H: loadDirectory()
    H->>FS: window.showDirectoryPicker()
    FS-->>U: native folder-permission prompt
    U-->>FS: grant
    FS-->>H: root dirHandle
    H->>H: revoke old blob URLs, reset queues/undo
    H->>DB: initProjectDatabase(dirHandle)
    DB->>FS: read/create .nata-sort-db.json
    DB-->>H: CompleteProjectState (folders, mapping, cache, ...)
    loop dirHandle.values() (top-level only)
        H->>FS: getFile() for each supported image/video
        H->>H: build PhotoFile (+ blob URL if previewable)
    end
    H->>EX: extractMetadata() for files missing cached date (8 concurrent, header-only)
    EX-->>H: capture dates
    H->>H: sort chronologically (dateTaken, fallback lastModified)
    H->>DB: updateDatabaseMetadata(cache)
    H->>FS: re-open each saved sort sub-folder handle
    H->>H: restore folders / mapping / mode / currentIndex / operations
    H-->>A: state populated → workspace renders
```

Key points: scanning is **top-level only** (not recursive); each previewable file gets a blob URL up front; capture-date extraction is **concurrent (8 workers), header-only (first 2 MB for images)**, and **cache-backed** so re-opening the same folder is near-instant; the final order is oldest-first by capture date, breaking ties by filename.

### 6.2 Assign / sort a photo

```mermaid
sequenceDiagram
    actor U as User
    participant CV as ContentViewer
    participant A as App
    participant H as useSessionFacade
    participant FS as File System Access API
    participant DB as project-db.service

    U->>CV: press key "1".."9" (or tap folder button)
    CV->>A: onAssign(currentIndex, shortcut)
    A->>H: assignPhotoToFolder(index, folderId)
    H->>FS: getUniqueFileName(targetDir, name)  %% collision-safe
    alt moveMode = "cut"
        H->>FS: handle.move() (or copy-then-delete fallback)
        H->>FS: re-acquire handle at new location
        H->>H: mark PhotoFile.moved = true
    else moveMode = "copy" (default)
        H->>FS: writeFileTo(targetDir, uniqueName, file)
    end
    H->>H: update sortedPhotos, operations, undoStack (max 20), currentIndex++
    H->>DB: updateDatabaseAfterOperation(...)  %% enqueued write
    DB->>FS: read-modify-write .nata-sort-db.json
    H-->>A: state updates → advance to next photo
```

The controller advances `currentIndex` immediately for a fluid keyboard workflow; the disk write is fire-and-forget but **serialized** (see next). On failure, a `success:false` operation is still logged and persisted so the operation log reflects reality. **Undo** (`Ctrl/Cmd+Z`) reverses the last entry — moving a cut file back to root, or deleting the copied duplicate — and pops the undo stack (bounded at 20 entries).

### 6.3 Persist to disk (single-writer)

```mermaid
sequenceDiagram
    participant H as useSessionFacade (many callers)
    participant Q as writeChain (promise queue)
    participant DB as writeDatabaseFile
    participant FS as File System Access API

    Note over H,Q: assign, undo, folder add/remove, mode change, metadata flush
    H->>Q: enqueue(task A)
    H->>Q: enqueue(task B)  %% e.g. key held down → rapid-fire
    H->>Q: enqueue(task C)
    Q->>DB: run A: load → modify → write
    DB->>FS: createWritable → write JSON → close
    Q->>DB: run B (only after A settles)
    Q->>DB: run C (only after B settles)
    Note over Q: a rejected task does not break the chain
```

Every mutation is a **read-modify-write of the same JSON file**. Running them concurrently would interleave reads and writes and silently drop updates (very easy to trigger by holding a shortcut key). `project-db.service.ts` funnels *all* writes through a single `writeChain` promise so they execute strictly one at a time — see [§10](#10-persistence-architecture).

---

## 7. Services layer

The services are **stateless, framework-free modules** (no React) that the controller calls. Each owns one concern.

### 7.1 `project-db.service.ts` — persistence

[src/core/project/db/project-db.service.ts](../src/core/project/db/project-db.service.ts). Owns `.nata-sort-db.json` (schema `DB_VERSION = "2.0"`, `MAX_OPERATIONS = 50`). Public surface: `initProjectDatabase`, `updateDatabaseAfterOperation`, `updateDatabaseFolders`, `updateDatabaseMode`, `updateDatabaseMetadata`, `loadProjectState`. All writes go through `enqueue()`/`writeChain`. The load path validates shape + version, then runs `sanitizeState()` which strips prototype-pollution keys (`__proto__`/`constructor`/`prototype`) via `safeRecord()` into `Object.create(null)` maps, bounds every collection (`MAX_SORTED_ENTRIES`/`MAX_METADATA_ENTRIES` = 100 000, `MAX_FOLDERS` = 1 000, operations sliced to 50), and coerces `moveMode`/`currentIndex` to safe defaults. A missing, corrupt, or version-mismatched file returns `null` (reset) with a visible warning — it never throws.

### 7.2 `metadata.ts` — metadata & chronology

[src/core/media/metadata.ts](../src/core/media/metadata.ts). `extractMetadata(file)` dispatches on category:

- **Images**: reads only the first `MAX_HEADER_BYTES` (2 MB) slice and parses with `ExifReader` (`expanded: true`) — camera make/model, lens, ISO, shutter, aperture, focal length, capture date, dimensions, megapixels.
- **Video**: uses `mediainfo.js` `analyzeData` with a chunked reader — duration, fps, codecs, bitrate, dimensions, and phone-recording QuickTime date/camera tags.

It also exports `parseCaptureDate` (the chronological sort key) and the display formatters (`formatFileSize`, `formatDate`, `formatTimestamp`, `formatDuration`, `formatBitrate`). `parseFlexibleDate` normalizes the many date shapes EXIF and mediainfo emit (`"2023:01:02 13:04:05"`, ISO 8601, `"UTC …"`).

### 7.3 `raw-decoder.ts` — RAW preview

[src/app/platform/raw-decoder.ts](../src/app/platform/raw-decoder.ts). `decodeRawImage(file)` returns an object URL or `null`. Full detail in [§12](#12-previewdecoding-pipeline).

### 7.4 Supporting config & lib (not services, but IO-adjacent)

- [media/config/file-formats.ts](../src/features/media/config/file-formats.ts) — the format registry (`PHOTO_FORMATS`) with `extensions`, `mimeTypes`, `label`, `category` (`standard | raw | vector | video | other`), and `previewable`; plus `isSupportedImage`, `isPreviewable`, `getFileFormatInfo`. HEIC/HEIF is marked **non-previewable** because Chromium cannot decode it in `<img>`.
- [utils/folder-name.ts](../src/features/sorter/utils/folder-name.ts) — `validateFolderName()` rejects path separators, Windows-reserved punctuation, ASCII control chars, `"."`/`".."`, reserved device names (`CON`/`PRN`/`AUX`/`NUL`/`COM1-9`/`LPT1-9`), trailing dot/space, and names > 200 chars. Defense-in-depth on top of the File System Access API's own path-segment rejection.
- [shared/lib/utils.ts](../src/shared/lib/utils.ts) — `cn()` (clsx + tailwind-merge).

---

## 8. File System Access API integration & handle lifecycle

All local IO goes through native handles obtained from `window.showDirectoryPicker()`. The controller keeps a small set of pure helpers for file operations and a disciplined handle lifecycle.

**Pure file helpers** (no component state) in the hook:

| Helper | Responsibility |
| --- | --- |
| `fileExists(dir, name)` | Probe via `getFileHandle`, catch = false |
| `getUniqueFileName(dir, name)` | Append `_1`, `_2`, … so copies/moves never overwrite |
| `writeFileTo(dir, name, file)` | `createWritable → write → close`, returns the new handle |
| `moveFileHandle(...)` | Native `handle.move()` when available, else copy-then-delete |

**Handle lifecycle rules:**

- The **root** directory handle lives in `rootDirHandleRef`; **sort sub-folder** handles live in `folderDirHandlesRef` (`Map<folderId, dirHandle>`). Both are refs, both are session-scoped, neither is persisted.
- On every open, saved folders are **re-acquired** from disk by name; a folder that no longer exists is skipped with a warning, and its mappings are dropped.
- After a **cut**, the file handle is **re-acquired at its new location** so it is never stale, and `PhotoFile.moved` is set.
- **Blob URLs** for previews are created on load and **revoked** on reload/unmount (`revokeAllUrls`) to avoid memory leaks; a failed `<img>` decode can request a fresh URL via `recreatePreviewUrl`.

Because the API is Chromium-only, `loadDirectory` guards on `"showDirectoryPicker" in window` and surfaces a clear Indonesian error otherwise. A user-cancelled picker (`AbortError`) is treated as a no-op, not an error.

---

## 9. Persistence architecture (single-writer promise chain)

The durable project state is one file, `.nata-sort-db.json`, written **inside the opened folder**. Its shape (`CompleteProjectState`) holds: `version`, `folders[]`, `sortedPhotos` (keyed by **file name**), `moveMode`, `currentIndex`, `operations[]` (max 50), an optional `metadataCache`, `stats`, and a `timestamp`.

The central design decision is the **single-writer promise chain**:

```ts
let writeChain: Promise<unknown> = Promise.resolve();

const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
  const run = writeChain.then(task, task);   // run after the previous task, pass or fail
  writeChain = run.then(() => undefined, () => undefined); // keep the chain alive on rejection
  return run;
};
```

Every mutating export (`initProjectDatabase`, `updateDatabaseAfterOperation`, `updateDatabaseFolders`, `updateDatabaseMode`, `updateDatabaseMetadata`) wraps its read-modify-write in `enqueue()`. This guarantees **serialized, non-interleaving writes** even under rapid-fire input, and a rejected task never stalls the queue. Writes themselves are atomic-ish: `getFileHandle({create:true}) → createWritable() → write(JSON) → close()`. Metadata persistence is additionally **debounced 1500 ms** in the controller so lazy extraction doesn't thrash the disk.

The **load path is defensive** because the file is untrusted input (it lives in a user-writable folder and could be corrupt or crafted): `isValidState` shape check → version check → `sanitizeState` (prototype-pollution stripping + collection bounds + scalar coercion). See [SECURITY.md](SECURITY.md) for the threat model behind these guards.

---

## 10. Domain data model

The core types ([src/features/sorter/types/sorter.types.ts](../src/features/sorter/types/sorter.types.ts)) draw a hard line between **session objects** (which hold handles and `File`s) and **persistable records** (which hold none).

```mermaid
classDiagram
    class PhotoFile {
        number id
        string key  «file name, stable mapping key»
        string name
        FileSystemFileHandle handle
        File file
        string|null url  «blob URL»
        number size
        FileFormatConfig format
        PhotoMetadata metadata
        boolean moved?
    }
    class SortFolder {
        string id  «crypto.randomUUID»
        string name
        string|null shortcut  «"1".."9"»
        string color  «tailwind class»
        number createdAt
        FileSystemDirectoryHandle|null dirHandle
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

`SorterPage` is the only view module that owns the controller; everything else under `components/` is presentational and prop-driven.

- **Layout**: a flat 48 px `Navbar` (mark + "NATA", main views — hidden while there is only one —, close project, and one help/settings button that opens the Settings dialog: Shortcuts, Appearance (theme, language), About, Changelog) over a full-height `main`; the toast region (`StatusIndicator`) floats bottom-right. On `lg` (≥ 1024 px) `EditorView` is three panels plus a 28 px `StatusBar`: a 248 px folders panel (`FolderManager`), the canvas (view toggle, `ContentViewer` / `GridView`, `Filmstrip`) and a 320 px details panel (`MetadataPanel`, `OperationLog`, `Stats`); each panel scrolls on its own. Below `lg` it is one column, the two panels open as sheets (`DialogContent side="left" | "bottom"`, rendered once via `useMediaQuery`), and a fixed 72 px `MobileActionBar` shows prev/next plus one colored button per folder. See [UI-Design.md](UI-Design.md).
- **Keyboard & touch** (in `ContentViewer`): `←/→` navigate, `Space` = next, `1`–`9` assign to the matching folder, `U` = jump to next unsorted, `Ctrl/Cmd+Z` = undo. Shortcuts are **ignored while typing** in an `input`/`textarea`/`contentEditable`. Mobile swipe uses a 50 px threshold.
- **States**: empty (pick-folder), loading (spinner + progress text), viewer (image / video / RAW-decoding / preview-unavailable), all-sorted (green alert), error (`Banner` / `GlobalErrorBoundary`). Transient feedback is via the status-store toasts.
- **Design tokens**: `src/app/styles/globals.css` in OKLCH, light on `:root`, dark on `.dark`, radius scale derived from `--radius: 0.625rem`. UI primitives are in-house components (Dialog, Tooltip, Menu, Checkbox and Switch are built on Base UI `@base-ui/react`; the rest are small in-house components; no Radix/shadcn) with lucide icons. All user-facing text goes through i18next (English + Indonesian): strings live in `locales/{en,id}.json` next to the code that uses them, and `src/app/i18n` loads and registers them.
- **Accessibility**: aria-labels on nav/folder buttons, labelled radio groups for theme and language in Settings, full keyboard operation, and a focus-visible ring (`outline-ring/50`).

The UI copy is **Indonesian** (`lang="id"`); the code, comments, README, and this document are English.

---

## 12. Preview/decoding pipeline

Previewing is where most of the client-side compute lives. Standard raster formats and SVG render directly via `<img src=blob:>`; video renders in a `<video>` element. Two categories need real decoding work: **RAW** stills and **video metadata**.

### 12.1 RAW preview (`raw-decoder.ts`)

RAW files are not previewable in `<img>`, so the controller decodes them on demand when a RAW becomes the current photo. The strategy is **quality-first but reliability-biased**:

```mermaid
flowchart TD
    start["decodeRawImage(file)"] --> scan["Scan bytes for JPEG SOI markers (FF D8 FF)"]
    scan --> cands["Slice each candidate SOI→next SOI, cap 40MB, sort widest-first"]
    cands --> valid["Validate up to 6 via createImageBitmap(); keep the widest"]
    valid --> sharp{"embedded preview<br/>width ≥ 800px?"}
    sharp -->|yes| reenc["Re-encode to bounded JPEG ≤ 2048px"] --> done["object URL"]
    sharp -->|no| size{"file ≤ 80MB?"}
    size -->|yes| libraw["libraw-wasm full decode<br/>half-size · AHD · sRGB · 20s timeout"]
    size -->|no| fallback["use small embedded preview if any"]
    libraw --> checks["patch worker hang · all-white check · terminate worker"]
    checks --> done
    fallback --> done
    valid -->|none decodes| nullres["null → 'preview unavailable'"]
```

Constants: `MAX_FULL_DECODE_BYTES` = 80 MB, `SHARP_PREVIEW_MIN_WIDTH` = 800, `MAX_CANDIDATE_BYTES` = 40 MB, `MAX_PREVIEW_DIM` = 2048, `LIBRAW_TIMEOUT_MS` = 20 000.

Robustness measures worth calling out:

- **`patchLibRawWorker()`** works around an upstream `libraw-wasm` bug (through ≥ 1.4.0) where a worker error read the rejecter from the wrong key, leaving the decode promise pending forever ("n is not a function"). The patch re-binds `onmessage`/`onerror` so the promise always settles.
- Every libraw call is wrapped in **`withTimeout`** (20 s); the decoded buffer is checked for an **all-white** failure signature; and the **worker is terminated** in a `finally` so decoding many RAWs doesn't accumulate workers.
- The controller tracks decode state in refs (`rawDecodeQueueRef`, `rawPreviewKeysRef`, `failedRawDecodesRef`) so a file is decoded at most once and a prior failure is never retried in a loop.

### 12.2 Video metadata (`mediainfo.js`)

Video metadata is extracted with `mediainfo.js` via a chunked reader. Note the accepted limitation: `MediaInfoModule.wasm` is **not emitted at build time** (Vite cannot resolve its runtime `new URL()`), so video metadata **degrades gracefully** — the extractor catches the failure and returns the default metadata rather than crashing. This is a functional, non-security note (also recorded in [SECURITY.md](SECURITY.md)). `mediainfo.js` is excluded from Vite's dependency pre-bundling (`optimizeDeps.exclude`) for this reason.

### 12.3 Lazy metadata extraction

Beyond the initial capture-date pass, full metadata is extracted **lazily** for the current photo plus its two neighbors, guarded by `metaQueueRef` so each key is processed once, cached in `metadataCacheRef`, mirrored into `metadataByKey` React state for display, and **debounced-persisted** to the DB. `App` merges the freshest lazily-extracted metadata into the current photo before handing it to `MetadataPanel`.

---

## 13. Build & bundling

The build is **Vite 8 (rolldown)** with three plugins plus a small inline one ([vite.config.ts](../vite.config.ts)):

- **`@vitejs/plugin-react`** — React 19 + fast refresh.
- **`@tailwindcss/vite`** — Tailwind CSS v4.
- **`vite-plugin-pwa`** (Workbox) — the offline service worker.
- **Boot splash** — `index.html` ships an inline `<style>` and a static `.boot` block inside `#root`; React replaces it on first render, and `RouteLoading` (the `HydrateFallback`) renders the same markup through `BootSplash`, so the loading screen is continuous from first paint.
- **`preload-sorter-page`** (inline) — `/` is the only page and its chunk is lazy, so the plugin adds `<link rel="modulepreload">` for `SorterPage` and its imports to `index.html`; the chunk downloads in parallel with the entry instead of after it runs. Same-origin, so no CSP change.

**Aliasing**: `@` → `src`. **Build script**: `bun check && vite build` → `/app/dist`. Output is **content-hashed** assets under `/assets/*` (immutable, cache-forever) plus non-hashed entry files (`index.html`, `sw.js`, manifest, icons) that must always revalidate — the static server enforces exactly this split (see [§14](#14-deployment-architecture)).

**PWA / service worker:**

- `registerType: "prompt"` — a new SW **waits** (no `skipWaiting`/`clientsClaim`) until the user presses **Reload** in `UpdateBanner`, which posts `SKIP_WAITING` and reloads that tab once on `controllerchange`. Other tabs keep their version. Reload is disabled while a project write is in flight (`save.store`).
- `injectRegister: false` — registration lives in `pwa.store.ts` using the native `navigator.serviceWorker` API (no `workbox-window` dependency, and **no inline `<script>`**, keeping the strict CSP intact). That store is the single owner of PWA state (waiting update, install event, installed flag); the offline-ready message goes through the existing toast store, which de-duplicates.
- Install: the `beforeinstallprompt` event is kept and used by the **Install app** button in Settings → About; browsers without it get a generic hint. The app never shows an install prompt on its own (the event is not `preventDefault`ed, so Chrome may show its own dismissible hint).
- Workbox precaches `js,css,html,wasm,svg,png,ico,woff2` with `maximumFileSizeToCacheInBytes = 4 MB` to cover the ~1.3 MB libraw WASM, `cleanupOutdatedCaches`, and `navigateFallback: /index.html` (denied for `/assets/*` and file-like paths, so a missing asset 404s). `public/screenshots/` is excluded from the precache. There is no runtime caching: the app makes no network requests for data.
- Manifest: `display: standalone`, theme/background `#1C1C1C`, 192 & 512 + maskable icons, two screenshots (wide, narrow), `launch_handler: navigate-existing`, English name "NATA — Local Photo & Video Sorter". Screenshots are regenerated with `node scripts/capture-screenshots.ts` against a running production build.

**Dependency hygiene** ([package.json](../package.json)): the browser bundle depends only on runtime libraries (React, exifreader ≥ 4.41.0, libraw-wasm, mediainfo.js, i18next/react-i18next, react-router, zustand, lucide, small lodash utilities). Build tools are in `devDependencies`, and `overrides` pin patched versions of dev/build-only transitive deps so `bun audit` is clean for both the full tree and `--prod`. See [SECURITY.md](SECURITY.md) for the audit findings.

Dev-time cross-origin isolation is provided by Vite's dev server headers (`COOP: same-origin`, `COEP: require-corp`), matching production.

---

## 14. Deployment architecture

The app deploys as a **single container** via `docker compose`. The runtime is an unprivileged nginx serving the compiled SPA. Its whole config is embedded in the [Dockerfile](../Dockerfile) (heredoc), so the repo's only deploy files are `Dockerfile` and `docker-compose.yml`. Node exists only in the build stage.

### 14.1 Multi-stage image

```mermaid
flowchart LR
    subgraph s1["Stage 1 · build (oven/bun:1.4.5-alpine)"]
        b2["bun install --frozen-lockfile"] --> b3["bun run --bun build → /app/dist"]
    end
    subgraph s2["Stage 2 · runtime (nginxinc/nginx-unprivileged:stable-alpine)"]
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

Behaviors: correct MIME types for `.wasm` (`application/wasm`, from nginx's `mime.types`) and `.webmanifest` (`application/manifest+json`, set by an explicit `location`); hashed `/assets/*` cached immutably while HTML/`sw.js`/manifest always revalidate (so PWA updates ship immediately); `/.well-known/security.txt` is served as a normal file; a `/healthz` liveness probe; SPA fallback that returns `index.html` for unknown **navigations** but a real **404** for missing assets (so the browser never parses `index.html` as JS/CSS/WASM); gzip compression (no brotli in stock nginx). `add_header` is declared once at server level and no `location` re-declares it, because nginx drops inherited headers as soon as a `location` sets its own; per-path `Cache-Control` therefore comes from a `$cache_control` map (declared without `always`, so a 404 never inherits `immutable`). There are no environment variables.

### 14.3 Response headers (verified live)

nginx sets a complete security-header set. The exact values are documented in [SECURITY.md](SECURITY.md); the load-bearing ones for the architecture are:

| Header | Value (summary) | Why the app needs it |
| --- | --- | --- |
| `Content-Security-Policy` | `default-src 'self'`; `script-src 'self' 'wasm-unsafe-eval'`; `img/media/connect` allow `blob:`/`data:`; `worker-src 'self' blob:`; no remote origins | Locks the app to itself; allows WASM compilation and locally generated blob previews; **no** `'unsafe-inline'`/`'unsafe-eval'` for scripts |
| `Cross-Origin-Opener-Policy` | `same-origin` | Process-isolate the tab |
| `Cross-Origin-Embedder-Policy` | `require-corp` | Unlock `SharedArrayBuffer` for the WASM workers |
| `Cross-Origin-Resource-Policy` | `same-origin` | Complete cross-origin isolation |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` | Always sent; browsers only honour it over HTTPS (behind a TLS terminator) |
| `Permissions-Policy` | deny all powerful features; allow only self `fullscreen` + `picture-in-picture` | The media viewer is the only feature that needs a capability |

### 14.4 Compose hardening

[docker-compose.yml](../docker-compose.yml): `read_only` root filesystem + `tmpfs /tmp` (16 MB), `security_opt: no-new-privileges:true`, `cap_drop: ALL`, `deploy.resources.limits` (1 CPU / 128 MB, 32 MB reservation), a `/healthz` healthcheck (`wget --spider`), json-file log rotation (10 MB × 3), `restart: unless-stopped`, port `8080:8080`.

For **public HTTPS**, terminate TLS at the platform edge (Cloudflare, a load balancer, or an existing Caddy/Traefik) and forward to the container.

---

## 15. Directory structure

| Path | Role |
| --- | --- |
| [`src/app/main.tsx`](../src/app/main.tsx) | Bootstrap: i18n init, SW registration, mount `StrictMode → App` (`App` = `AppProviders` (`GlobalErrorBoundary → ThemeProvider → TooltipProvider`) around the React Router `RouterProvider`) |
| [`src/app/App.tsx`](../src/app/App.tsx) | Providers and the router; the sorting view is `src/features/sorter/pages/SorterPage.tsx` (composes `EditorView` and the start screen) |
| [`src/core/session/session.ts`](../src/core/session/session.ts) | **Controller** (headless): owns all session state, orchestrates loading, sorting, undo, decode, persistence |
| [`src/app/binding/useSessionFacade.ts`](../src/app/binding/useSessionFacade.ts) | The React binding: one session per mounted page, `useSyncExternalStore`, picker, drop, window focus, haptics |
| [`src/core/project/db/project-db.service.ts`](../src/core/project/db/project-db.service.ts) | `.nata-sort-db.json` read-modify-write via the single-writer chain; load-time sanitization |
| [`src/core/media/metadata.ts`](../src/core/media/metadata.ts) | Image EXIF + video mediainfo extraction; capture-date parsing; display formatters |
| [`src/app/platform/raw-decoder.ts`](../src/app/platform/raw-decoder.ts) | RAW preview pipeline (embedded-JPEG scan + libraw fallback) |
| [`src/features/media/config/file-formats.ts`](../src/features/media/config/file-formats.ts) | Format registry + `isSupportedImage`/`isPreviewable`/`getFileFormatInfo` |
| [`src/shared/stores/status.store.ts`](../src/shared/stores/status.store.ts) | Zustand toast store (max 3, auto-expire) with React-free helpers |
| [`src/core/project/folders/folder-name.ts`](../src/core/project/folders/folder-name.ts) | `validateFolderName()` defense-in-depth |
| [`src/shared/lib/utils.ts`](../src/shared/lib/utils.ts) | `cn()` (clsx + tailwind-merge) |
| [`src/core/project/project.types.ts`](../src/core/project/project.types.ts) | Domain types (`PhotoFile`, `PhotoMetadata`, `SortFolder`, `SortedMapping`, `SortOperation`, `ProjectState`) |
| `src/features/sorter/components/` | Presentational components — `ContentViewer`, `FolderManager`, `MetadataPanel`, `OperationLog`, `Stats`, `ProgressBar`, `StatusIndicator`, `MobileActionBar`, `app/Navbar`, theme/error components |
| `src/shared/components/ui/` | In-house primitives (action-bar, badge, banner, button, canvas-toolbar, catalog-marks, confirm-dialog, dialog, dropdown-menu, empty-state, input, kbd, panel-section, progress, scroll-area, segmented-control, select, selection-bar, shortcut-help, spinner, swatch-picker, switch, tabs, tooltip, …; Dialog, Tooltip, Menu, Checkbox and Switch use Base UI) |
| `src/app/i18n/`, `src/app/config/i18n.config.ts` | i18next setup: options in the config, and the orchestrator that globs every `src/**/locales/<lang>.json` (file name = language) and registers it. Non-React code imports `t` from `i18next` |
| `**/locales/{en,id}.json` | Flat, dot-namespaced strings, one folder per segment that uses them (e.g. `features/sorter/components/locales`); a key shared by several layers lives in the lowest one |
| `src/app/styles/globals.css` | OKLCH design tokens (light `:root` / dark `.dark`), radius scale |
| [`vite.config.ts`](../vite.config.ts) | Vite + React + Tailwind + PWA config, `@`→`src` alias, dev COOP/COEP |
| [`Dockerfile`](../Dockerfile) | Two-stage build (oven/bun:1.4.5-alpine → unprivileged nginx) with the nginx config embedded |
| [`docker-compose.yml`](../docker-compose.yml) | Single-container deployment + hardening |

---

## 16. The engine (`src/core`, in progress)

The target architecture is in [`nata-arsitektur-headless.html`](../../nata-arsitektur-headless.html) (workspace root): three layers, **view** (`features`, `shared/components`: UI only), **adapter** (`src/app`: app actions that call the engine, turn its notices and error codes into text and toasts, wire the browser platform, and bind the session state to components) and **engine** (`src/core`: pure TypeScript, no React, no DOM, no translations).

Rules, enforced by `bun run check` (`scripts/check-architecture.ts`), oxlint and `tsconfig.core.json` (a project with no DOM library, so naming `document` or `KeyboardEvent` in the engine does not compile):

- `core` imports nothing outside `core` except pure packages; no React, `zustand` (only `zustand/vanilla`), `i18next`, toasts or stores.
- Code outside `core` imports an engine through its door only: `@/core/<engine>` (`core/<engine>/index.ts`).
- The engine reaches the platform through **ports** (`core/ports`): `FolderPort` (a folder on disk; the browser's File System Access handle fits it as it is), the small ports (`KeyValuePort`, more to come) and, later, `DecoderPort`. The app hands them over once with `configureCore`.
- The engine says things with a **code**, not text: `notify({ kind, code, params })` and `throw new CoreError(code, params)`; `code` is the i18n key. The adapter translates.
- Done: ports and rules, pure parts, services and notices, the headless session (`core/session/createSession`: state, `subscribe`, actions, events), the adapter (`src/app/binding/useSessionFacade`, `src/app/platform`, `src/app/session`, `SessionBound`) and the Node side: `mcp/node-folder.ts` is a `FolderPort` over `node:fs`, so the MCP server's "no tab" mode (`mcp/disk.ts`) writes the shared catalog and the audit log with the same engine code as the tab (`core/project/catalog`, `core/project/audit.ts`).
- A core file that `mcp/` reaches at runtime imports its neighbours with an explicit `.ts` extension, so `node mcp/server.ts` (type stripping) can run it; the packed server is bundled, and `ws` is its one runtime dependency.

## 17. Related documents

- [SECURITY.md](SECURITY.md) — threat model, CSP/cross-origin isolation, dependency audit, DB sanitization, container hardening.
- [TDD.md](TDD.md) — test strategy and design decisions.
- [README.md](../README.md) · [CHANGELOG.md](../CHANGELOG.md) — user-facing overview and version history.
