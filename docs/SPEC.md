# NATA — Functional Specification

The authoritative functional specification for NATA: a 100% client-side, browser-based photo and video sorter. This document defines *what* the application does — its scope, behaviours, limits, edge cases, and acceptance criteria — independent of implementation detail.

Version 2.10.0 · Last updated 2026-12-17 · Status: Living document

> **Guiding principles.** This document and the codebase follow six code principles — **Clean Code**, **YAGNI**, **DRY**, **KISS**, **Semantic** naming/HTML, and **A11y** (accessibility). In this spec they appear as precise, bounded, testable requirements that specify only what the product needs (YAGNI) and call out accessible behavior (A11y). Full definitions and verification: **[PRINCIPLES.md](PRINCIPLES.md)**.

---

## 1. Overview & scope

NATA is a single-view web application that lets a user triage a local folder full of photos and videos and file each item into named sub-folders using single-key shortcuts. Everything runs in the browser: files are read and written directly on the user's disk through the [File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API) (`window.showDirectoryPicker`). Nothing is uploaded, there is no backend for user data, no telemetry, and no network egress of file contents.

The typical workflow:

```mermaid
flowchart LR
    A[Open a local folder] --> B[Scan top-level<br/>images & videos]
    B --> C[Order chronologically<br/>by capture date]
    C --> D[Preview each file]
    D --> E{Assign to a<br/>sort folder 1-9}
    E -->|Copy or Cut| F[File written into<br/>target sub-folder]
    F --> G[Auto-advance to<br/>next file]
    G --> D
    E -.->|Undo Ctrl/Cmd+Z| D
    G --> H[All sorted 🎉]
```

### In scope

- Opening one local directory at a time and scanning its **top-level** images and videos.
- Ordering files by capture date/time (with a robust fallback).
- Creating sort sub-folders inside the opened directory and assigning files to them via **Copy** (duplicate) or **Cut** (move).
- Undo of the most recent sort, filename-collision safety, keyboard/mouse/touch navigation, lazy metadata extraction, RAW/video preview, project persistence, offline PWA operation, theming, a responsive desktop/mobile layout, a single/grid view with multi-select and batch sort, a filter bar, shared-catalog marks (rating, colour label, pick/reject flag) written to `.creative-suite.json` only through `catalog.service.ts`, recent projects, and an opt-in MCP server for AI agents (§16).

### Out of scope

See [§13 Non-goals](#13-non-goals). Broadly: no uploading, no recursion into sub-folders, no editing/renaming/deleting of source files beyond the sort operation, no multi-folder or multi-tab sessions, and no server-side processing.

### Related documents

- [ARCHITECTURE.md](ARCHITECTURE.md) — source map and module responsibilities.
- [SECURITY.md](SECURITY.md) — threat model, CSP, headers, and audit results.
- [DEPLOYMENT.md](DEPLOYMENT.md) — container, server, and hosting.
- Primary source of truth in code:
  [src/core/session/services/session.service.ts](../src/core/session/services/session.service.ts),
  [src/core/media/helpers/file-formats.helpers.ts](../src/core/media/helpers/file-formats.helpers.ts),
  [src/core/db/stores/project-db.store.ts](../src/core/db/stores/project-db.store.ts),
  [src/core/media/services/metadata.service.ts](../src/core/media/services/metadata.service.ts),
  [src/app/platform/raw-decoder.ts](../src/app/platform/raw-decoder.ts),
  [src/core/folders/helpers/folder-name.helpers.ts](../src/core/folders/helpers/folder-name.helpers.ts),
  [src/core/project/types/project.types.ts](../src/core/project/types/project.types.ts).

---

## 2. Glossary & definitions

| Term | Definition |
| --- | --- |
| **Opened folder / root** | The single directory the user selects with the OS folder picker. All scanning, sort sub-folders, and the project database live here. Represented by a `FileSystemDirectoryHandle`. |
| **Photo / file / item** | Any supported image *or* video at the top level of the opened folder. In the UI these are all "photos". Internally modelled as a `PhotoFile`. |
| **Sort folder** | A sub-folder created inside the opened folder that files are sorted into. Modelled as a `SortFolder` with a colour and an optional `1`–`9` shortcut. |
| **Shortcut** | A key bound to one sort folder. The first nine folders get the digits `1`–`9` by default, later ones start without a key; any key can be rebound (FR-SORT-1a). |
| **Copy mode** | Assigning a file duplicates it into the target folder; the original stays in the root. |
| **Cut mode** | Assigning a file **moves** it into the target folder; it is removed from the root. |
| **Key** | The stable identifier used for persisted mappings: the file **name** (e.g. `IMG_0421.CR2`). Not the array index. |
| **Sorted mapping** | The `{ fileName -> folderId }` record of which folder each file was filed into. |
| **Operation** | A fully serializable, handle-free record of one sort action (`SortOperation`) shown in the operation log. |
| **Undo stack** | An in-memory (non-persisted) stack of up to 20 reversible sort actions (one entry per single or batch sort). |
| **Project database** | A single JSON file, `.nata-sort-db.json`, written inside the opened folder. Schema version `2.0`. Older names (`nata-sort-db.json`, `nata-photo-db.json`, `photo-sorter-db.json`) are still read. |
| **Previewable** | A format flag indicating the browser can render the file directly in an `<img>`/`<video>` element. RAW and HEIC/HEIF are non-previewable (RAW is handled by a decoder; HEIC has no in-browser decode). |
| **Embedded preview** | A JPEG image stored inside a RAW file by the camera, used as the fast/sharp preview source. |
| **PWA** | Progressive Web App: the installable, offline-capable packaging of the app. |

---

## 3. Supported platforms & browser requirements

| Requirement | Detail |
| --- | --- |
| **Browser engine** | Chromium-based only: Google Chrome, Microsoft Edge, Opera (and other current Chromium browsers). |
| **Hard dependency** | The [File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API) (`window.showDirectoryPicker`). |
| **Unsupported** | Firefox and Safari do **not** implement `showDirectoryPicker`; the app cannot open a folder there. |
| **Secure context** | Must be served over HTTPS (or `http://localhost`). The File System Access API and the service worker require a secure context. Cross-origin isolation (COOP/COEP) is also enabled by the host — see [SECURITY.md](SECURITY.md). |
| **Native move optimization** | When `FileSystemFileHandle.move()` is available, Cut uses it; otherwise the app falls back to copy-then-delete (functionally identical, slightly slower). |
| **RAW decode** | Uses WebAssembly (`libraw-wasm`) and Web Workers; requires `wasm-unsafe-eval` in the CSP (granted by the host) and worker support. |
| **Language** | The user interface is English by default (`lang="en"`) with an Indonesian option (Settings → Appearance); strings live in `locales/{en,id}.json` next to the code that uses them. Code, comments, README, and this document are English. |

**FR-PLATFORM-1.** On a browser without `showDirectoryPicker`, opening a folder MUST fail gracefully with a visible error toast and message (localized; English: *"Your browser does not support the File System Access API"*). No exception may reach the user unhandled.

---

## 4. Supported file formats

The format registry lives in [src/core/media/helpers/file-formats.helpers.ts](../src/core/media/helpers/file-formats.helpers.ts). A file is **supported** (i.e. shown in the sorter) if its lowercased extension matches any entry below. `previewable` indicates whether the browser can render it directly. Extension matching is case-insensitive.

### 4.1 Standard raster images

All previewable via `<img>`.

| Format | Extensions | MIME | Previewable | Notes |
| --- | --- | --- | --- | --- |
| JPEG | `.jpg` `.jpeg` `.jpe` | image/jpeg | Yes | Most common; EXIF-rich. |
| PNG | `.png` | image/png | Yes | |
| GIF | `.gif` | image/gif | Yes | Animated GIFs play in `<img>`. |
| WebP | `.webp` | image/webp | Yes | |
| AVIF | `.avif` | image/avif | Yes | |
| BMP | `.bmp` `.dib` | image/bmp | Yes | |
| TIFF | `.tiff` `.tif` | image/tiff | Yes | Rendered natively by Chromium. |

### 4.2 RAW formats

None are previewable directly; each is handled by the RAW decoder ([§8](#8-raw--video-preview)).

| Format | Extensions | Previewable | Notes |
| --- | --- | --- | --- |
| Canon RAW | `.cr2` `.cr3` `.crw` | No | Decoder path. |
| Nikon RAW | `.nef` `.nrw` | No | |
| Sony RAW | `.arw` `.srf` `.sr2` | No | |
| Fuji RAW | `.raf` | No | |
| Panasonic RAW | `.rw2` `.raw` | No | `.raw` is a generic extension owned by Panasonic here. |
| Olympus RAW | `.orf` | No | |
| Pentax RAW | `.pef` `.ptx` | No | |
| Leica / DNG RAW | `.dng` `.rwl` | No | Adobe DNG and Leica raw. |
| Hasselblad RAW | `.3fr` | No | |
| Sigma RAW | `.x3f` | No | |

### 4.3 Vector

| Format | Extensions | MIME | Previewable | Notes |
| --- | --- | --- | --- | --- |
| SVG | `.svg` | image/svg+xml | Yes | Rendered via `<img src="blob:…">` so **embedded scripts never execute** (see [SECURITY.md](SECURITY.md)). |

### 4.4 Video

All previewable via the native `<video>` element with controls.

| Format | Extensions | MIME | Previewable | Notes |
| --- | --- | --- | --- | --- |
| MP4 | `.mp4` `.m4v` | video/mp4, video/x-m4v | Yes | |
| WebM | `.webm` | video/webm | Yes | |
| Ogg Video | `.ogv` | video/ogg | Yes | |
| QuickTime | `.mov` `.qt` | video/quicktime | Yes | |
| AVI | `.avi` | video/x-msvideo | Yes | Playback depends on the OS codec. |
| WMV | `.wmv` | video/x-ms-wmv | Yes | Playback depends on the OS codec. |
| Matroska | `.mkv` | video/x-matroska | Yes | Playback depends on the OS codec. |
| Flash Video | `.flv` | video/x-flv | Yes | Playback depends on the OS codec. |
| MPEG | `.mpeg` `.mpg` `.mpe` | video/mpeg | Yes | |
| MPEG Transport Stream | `.ts` | video/mp2t | Yes | |
| 3GP | `.3gp` `.3g2` | video/3gpp, video/3gpp2 | Yes | |

> Note: `previewable: true` means NATA *offers* a native `<video>` player. Actual playback of container/codec combinations (AVI, WMV, MKV, FLV) is subject to the browser/OS decoders and may not play everywhere. This does not affect sorting.

### 4.5 Other

| Format | Extensions | MIME | Previewable | Notes |
| --- | --- | --- | --- | --- |
| ICO | `.ico` | image/x-icon | Yes | Windows icon. |
| HEIC/HEIF | `.heic` `.heif` | image/heic | **No** | Chromium cannot decode HEIC/HEIF in an `<img>`, so it is marked non-previewable rather than showing a permanently broken image. The file can still be sorted; the viewer shows a "Preview unavailable" placeholder. |

**FR-FORMAT-1.** Only files whose extension is in the registry are scanned; all other entries are ignored.
**FR-FORMAT-2.** A non-previewable file (RAW handled separately; HEIC/HEIF) MUST still be fully sortable, with its format label shown and a preview-unavailable placeholder where applicable.

---

## 5. Functional requirements

Requirements are grouped by feature area. Each area lists behaviour, limits, and edge cases; acceptance criteria are consolidated in [§14](#14-acceptance-criteria).

### 5.1 Folder opening & scanning

- **FR-OPEN-1.** The empty state presents a single "Open folder" action that invokes the OS directory picker (`window.showDirectoryPicker`); a project folder can also be dropped on the empty state.
- **FR-OPEN-2.** On selection, the app scans only the **top level** of the chosen folder (`dirHandle.values()`), non-recursively. Sub-folders are never descended into.
- **FR-OPEN-3.** Only entries of kind `file` whose extension is supported ([§4](#4-supported-file-formats)) become items. Everything else (unsupported files, sub-directories, the database file) is skipped.
- **FR-OPEN-4.** Reloading a (possibly different) folder resets the previous session: all blob URLs are revoked, the RAW decode queue, failed-decode set, metadata queue, and the undo stack are cleared, and error/operations state is reset.
- **FR-OPEN-5.** Opening a folder initializes or loads the project database (see [§6](#6-state--persistence-model)) and restores prior state where valid.
- **FR-OPEN-7.** Opened projects are remembered (up to 30, with the folder handle, in the browser's IndexedDB, never in the project database) and listed on the start screen; a project can be renamed (the name is NATA's only, the folder keeps its name) or removed from the list. Reopening one asks the browser for write permission again. An open project has its own URL (`/project/<id>`), so a reload offers to resume it.
- **FR-OPEN-8.** When the window regains focus and `.nata-sort-db.json` was changed by something else, the project is reloaded in place (same photo, info toast); if a save is still running a banner lets the user reload or keep their own state.
- **FR-OPEN-6.** If the user cancels the picker (`AbortError`), the app returns silently to the empty state — this is **not** an error.
- **Edge cases:** an empty folder or a folder with no supported files yields `totalPhotos === 0` and keeps the empty/pick-folder state. A folder with no supported files also shows *"No supported photos found in "{name}"…"*. A previously-recorded sort folder that no longer exists on disk is skipped with a toast, and mappings pointing at it are dropped on load.

### 5.2 Chronological ordering

- **FR-ORDER-1.** Items are ordered by **capture date/time, oldest first**. The sort key is the parsed capture date (`EXIF DateTimeOriginal` → `DateTimeDigitized` → `DateTime` for images; the QuickTime creation date, then mediainfo `Encoded/Recorded/Tagged/File-Modified` dates for video).
- **FR-ORDER-2.** When no capture date can be parsed, the key falls back to the file's `lastModified` (filesystem mtime).
- **FR-ORDER-3.** Ties are broken by file name (`localeCompare`) for a stable, deterministic order.
- **FR-ORDER-4.** To build the ordering, capture dates are extracted **concurrently** (up to 8 workers) over files lacking cached metadata; progress is shown as *"Reading photo dates N/total…"*. Files already in the metadata cache are not re-read, making subsequent opens of the same folder effectively instant.
- **FR-ORDER-5.** Date parsing is tolerant of multiple shapes: EXIF `"2023:01:02 13:04:05"`, ISO 8601 with `T`, `"2023-01-02 13:04:05"`, and mediainfo's `"UTC 2023-01-02 13:04:05"`. Unparseable strings yield `null` and trigger the mtime fallback.

### 5.3 Sorting — Copy vs Cut mode

- **FR-SORT-1.** Pressing a folder's shortcut (`1`–`9` by default), clicking its button in the sidebar `FolderManager`, or tapping it in the mobile one-tap row assigns the **current** file to that folder. With a multi-selection in the grid, the same action files the **whole selection** as one batch (one undo entry).
- **FR-SORT-1a.** A folder's shortcut can be rebound: click its badge, then press any key. Reserved app keys (`U`, `P`, `X`, `Space`, arrows, `Esc`, `Enter`, `Tab`, `?`), modifier combinations, and keys already used by another folder are refused (`validateShortcut`). A folder saved with `P` or `X` (now catalog keys) keeps existing but loses that shortcut on open, with a toast.
- **FR-SORT-2.** The mode is a global toggle. **Default is Copy.**
  - **Copy:** the file is written (duplicated) into the target folder; the original remains in the root.
  - **Cut:** the file is moved into the target folder (native `handle.move()` when available, else copy-then-delete). Its handle is re-acquired at the new location so it is never stale (the old `moved` flag was removed in 2.1.0).
- **FR-SORT-3.** A successful assignment: records the mapping `key -> folderId`, appends a success `SortOperation`, pushes an undo entry, auto-advances `currentIndex` to the next file in view (the filter applies; it stays on the last one), and persists the change to the database.
- **FR-SORT-4.** Re-assigning an already-sorted file to a different folder overwrites its mapping and performs a fresh copy/move into the new target. (The prior copy is not automatically removed; the mapping reflects the latest target.)
- **FR-SORT-5.** A failed assignment appends a failure `SortOperation` (with the error message), surfaces an error, does **not** advance, and still persists the failure to the operation log.
- **FR-SORT-7.** A photo that is already being sorted is skipped, so key auto-repeat or a double click cannot run the same copy or move twice.
- **FR-SORT-6.** Concurrent rapid assignments (e.g. holding a key) are safe: all database writes are funneled through a single serialized promise chain so updates cannot interleave or be dropped.
- **Edge cases:** if the target folder handle cannot be resolved, the assignment aborts with *"Target folder not found"*. Assigning the last file advances to (stays on) the last index.

### 5.4 Filename-collision handling

- **FR-COLLISION-1.** Copies and moves MUST NOT silently overwrite an existing file in the target folder.
- **FR-COLLISION-2.** When the target already contains a file of the same name, a numeric suffix is appended before the extension: `name.jpg` → `name_1.jpg`, `name_2.jpg`, … incrementing until an unused name is found.
- **FR-COLLISION-3.** The actual written name (`createdName`, which may differ from the original) is recorded in the undo entry so undo targets the right file.
- **Edge case:** files without an extension get the suffix appended to the whole name (`README` → `README_1`).

### 5.5 Undo

- **FR-UNDO-1.** `Ctrl/Cmd+Z` (or the Undo control) reverses the **most recent** sort operation.
- **FR-UNDO-2.** Reversal is mode-aware:
  - **Copy:** deletes the duplicate that was created in the target folder (`removeEntry(createdName)`).
  - **Cut:** moves the file back from the target folder to the root under its original name and re-acquires the restored handle.
- **FR-UNDO-3.** Undo removes the file's sorted mapping, pops the undo stack, restores `currentIndex` to the file's original position, and persists the reverted state.
- **FR-UNDO-4.** The undo stack holds at most **20** entries (oldest dropped). It is **in-memory only** and is cleared on folder reload — undo does not survive a page reload.
- **FR-UNDO-5.** Removing a sort folder drops any undo entries that target it, so undo can never reference a deleted folder.
- **Edge cases:** if one file of an entry cannot be reversed (for example it was removed outside NATA), undo carries on with the others and reports *"Some undos failed ({count})"*. Undo with an empty stack is a no-op (`canUndo` is false), and a second `Ctrl/Cmd+Z` while one is running is ignored.

### 5.6 Navigation & jump-to-unsorted

- **FR-NAV-1.** Navigation moves `currentIndex` within `[0, photos.length − 1]`, clamped at both ends. While a filter is on (§5.13), it steps over the photos in view only.
- **FR-NAV-2.** `→` / Space / next-button / left-swipe advance; `←` / prev-button / right-swipe go back.
- **FR-NAV-3.** `U` jumps to the **next unsorted** file in view, scanning forward and wrapping around the list; if all files are sorted it is a no-op.
- **FR-NAV-4.** Touch swipe (one finger, not zoomed) navigates past a **50 px** horizontal threshold or a quick flick; a shorter, slower movement snaps back.
- **FR-NAV-5.** Keyboard shortcuts are ignored while focus is in an `<input>`, `<textarea>`, or a `contenteditable` element, or inside an open modal dialog.
- **FR-NAV-6.** On desktop, the prev button is disabled at index 0 and the next button is disabled at the last index.

### 5.7 Lazy metadata extraction & display

- **FR-META-1.** Full metadata is extracted **lazily on demand** for the current file and its immediate neighbours (`currentIndex`, `+1`, `−1`), never for the whole list up front.
- **FR-META-2.** For images, only the **first 2 MB** (`MAX_HEADER_BYTES`) of the file is read and parsed with ExifReader, so huge RAW/TIFF files are never fully loaded into memory for metadata.
- **FR-META-3.** For video, `mediainfo.js` analyses the file via a chunked reader; General/Video/Audio tracks yield duration, fps, codecs, bitrate, and dimensions. Phone-recorded QuickTime `extra` tags are consulted for make/model/date.
- **FR-META-4.** Extracted metadata is cached in memory (`metadataByKey`) and persisted to the database metadata cache (debounced, 1.5 s, flushed when the project closes) so future opens are instant.
- **FR-META-5.** The metadata panel displays, when available: camera make/model, lens, ISO, shutter speed, aperture, focal length, date taken, dimensions, and megapixels (images); duration, fps, video/audio codec, bitrate, and dimensions (video). Missing values render as *None* (localized). For a RAW file the true sensor dimensions come from a second, on-demand `libraw` pass (EXIF only holds the embedded thumbnail's size); *calculating* is shown until it finishes.
- **FR-META-6.** All metadata and file-name text is auto-escaped by React on render; no metadata is ever interpreted as HTML.
- **Degradation:** if metadata extraction throws, a default/placeholder metadata object (`fileSize`, `megapixels: 0`, `dimensions {0,0}`, `isVideo`) is used and ordering falls back to mtime. `mediainfo.js`'s WASM module is not emitted at build time, so **video metadata degrades gracefully** — the extractor catches the failure and returns defaults (functional, non-security note; see [SECURITY.md](SECURITY.md)).

### 5.8 RAW & video preview

**RAW** ([src/app/platform/raw-decoder.ts](../src/app/platform/raw-decoder.ts), the browser's `DecoderPort`) — quality-first strategy, decoded on demand for the current RAW item only:

1. **Extract the largest embedded JPEG preview.** Scan for JPEG SOI markers (`FF D8 FF`), slice each candidate from its SOI to the next SOI (or EOF), capped at 40 MB (`MAX_CANDIDATE_BYTES`); validate up to the 6 largest candidates with `createImageBitmap`; pick the widest that actually decodes; re-encode it to a bounded JPEG (longest side ≤ **2048 px**, `MAX_PREVIEW_DIM`) so the cache stays small.
2. If a **sharp** embedded preview (width ≥ **800 px**, `SHARP_PREVIEW_MIN_WIDTH`) is found, use it directly.
3. Otherwise, if the file is ≤ **80 MB** (`MAX_FULL_DECODE_BYTES`), fall back to a full `libraw-wasm` sensor decode: half-size, AHD interpolation (`userQual: 3`), sRGB, camera white balance. Guarded by a **20 s** timeout (`LIBRAW_TIMEOUT_MS`), an upstream worker-hang patch (`patchLibRawWorker`), an all-white-output check, and worker termination after each decode.
4. Last resort: use whatever validated embedded preview was found, even if small; otherwise the viewer shows "Preview unavailable".

- **FR-RAW-1.** Only the currently-viewed RAW is decoded for the viewer (small RAW thumbnails for the grid and filmstrip are decoded separately); decoding is queued per key and never runs twice concurrently for the same file.
- **FR-RAW-2.** A RAW that fails to decode is recorded in a failed-decode set and is **not** retried automatically while the folder stays open (the viewer offers a manual retry).
- **FR-RAW-3.** Full sensor decode is **skipped** for files larger than 80 MB (embedded preview only).
- **FR-RAW-4.** While decoding, the viewer shows a spinner with *"Decoding RAW…"*.

**Video** — previewable formats render in a native `<video controls>` element sourced from a blob URL. No transcoding is performed.

**Standard images** — rendered in `<img>` from a blob URL. On a decode error, the object URL is recreated and the load retried up to **2** times before showing the spinner-cleared fallback (some large images fail the first decode).

### 5.9 Project persistence / database

See [§6](#6-state--persistence-model) for the full state & persistence model. Summary:

- **FR-DB-1.** A single JSON file, `.nata-sort-db.json`, schema version `2.0`, is auto-created inside the opened folder on first open and updated after every state change.
- **FR-DB-2.** Persisted: sort folders, the per-file sort mapping (keyed by file **name**), the move mode, `currentIndex`, a recent operation log (max 50), a per-file metadata cache, the last-written catalog collection snapshots (`collectionSnapshots`), stats, and a timestamp.
- **FR-DB-3.** All writes are serialized (single promise chain) and use `createWritable → write → close`.
- **FR-DB-4.** On load, the file is validated (shape + version) and **sanitized** (prototype-pollution stripping, size bounds, scalar coercion). A corrupt/invalid/older-version file is copied aside (the toast names the copy), then reset with a visible warning; a file from a newer major version is left untouched and not saved over.

### 5.10 PWA & offline

- **FR-PWA-1.** The app is an installable PWA (standalone display, English manifest name *"NATA — Local Photo & Video Sorter"*, theme/background colour `#1C1C1C`, 192 & 512 px and maskable icons, install-dialog screenshots under `public/screenshots/`, `launch_handler: navigate-existing`).
- **FR-PWA-2.** A Workbox service worker precaches JS/CSS/HTML/WASM and other assets for offline use, with `maximumFileSizeToCacheInBytes` of 4 MB to cover the ~1.3 MB `libraw` WASM.
- **FR-PWA-3.** Update strategy is `prompt`: a new SW waits, an update bar offers **Reload** only (no "Later": a new version is always taken, and the router brings the user back to the same page), and nothing reloads without the user pressing it. Reload is disabled while a save is running; only the clicked tab reloads, once.
- **FR-PWA-4.** The service worker is registered by `registerPwa()` in [pwa.store.ts](../src/shared/stores/pwa.store.ts) (called from `main.tsx`; production only), with the native `navigator.serviceWorker.register("/sw.js")` — no inline registration script is injected, preserving the strict CSP. An open tab checks for a new version hourly.
- **FR-PWA-5.** Settings → About shows an **Install NATA** button until the app is installed; it opens the browser's install prompt when the browser fired `beforeinstallprompt`, and otherwise says where the browser's own install option is. The first-time "ready to work offline" message is shown once.
- **Note:** offline covers the *application shell*. Opening a folder and processing files always works locally regardless of connectivity, because no network is involved in file handling.

### 5.11 Theming

- **FR-THEME-1.** Light and dark themes are available in Settings → Appearance (there is no "follow the system" option; a stored `system` counts as dark), next to an accent colour (NATA, RONA, KALA) and a "Reduce motion" switch. **Default theme is dark.**
- **FR-THEME-2.** The choices persist in `localStorage` under `nata-sort-theme`, `nata-sort-accent` and `nata-sort-reduce-motion`.
- **FR-THEME-3.** Design tokens are CSS custom properties in [tokens.css](../src/app/styles/tokens.css) (light on `:root`, dark on `:root[data-theme="dark"]`); `theme-init.ts` applies the stored theme before first paint.

### 5.12 Responsive & mobile

- **FR-RESP-1.** From 720 px up, the layout is a fixed-width (`w-60`) left panel holding `FolderManager` and `CatalogPanel`, beside a canvas with the progress bar, the viewer (single) or grid, and the filmstrip. A right-hand details panel (`MetadataPanel`, `OperationLog`, `Stats`) is docked from 1080 px; between 720 and 1079 px it floats over the canvas when opened from the Help menu.
- **FR-RESP-2.** Below 720 px, everything stacks into a single column. A fixed bottom action bar offers Previous, Sort (opens the folders sheet), the Single/Grid switch and Next, with a one-tap row above it holding one colour-coded button per sort folder; the details open in a bottom sheet.
- **FR-RESP-3.** Swipe navigation is available on touch devices (50 px threshold or a quick flick). Desktop arrow buttons are hidden on mobile; pinch-zoom and double-tap-to-reset work on touch, and a hover loupe on desktop.
- **FR-RESP-4.** Accessibility: navigation and folder-action buttons carry `aria-label`s, theme and language are labelled radio groups in Settings, a two-tone focus-visible ring is present on every focusable element, and the app is fully keyboard-operable.

### 5.13 Catalog marks, filter & grid

- **FR-CAT-1.** Each file can carry a rating (0–5), a colour label (red, yellow, green, blue, purple, or a custom colour) and a flag (pick or reject), set with the shortcuts in [§7](#7-keyboard-shortcuts) or the catalog panel (purple only from the panel). The Label row of the panel is None, five presets and a custom cell (a rainbow ring) that opens the colour picker; a custom label is stored as `colorLabel: "#rrggbb"` (lowercase). Choosing the value a file already has clears it. Marks work in the viewer, the grid and the filmstrip, and are stored in the shared catalog `.creative-suite.json` (`schemaVersion` 2, shared with RONA and KALA), never in the project database.
- **FR-CAT-1a.** The colour picker (a 232 px card: saturation/brightness area, hue slider, hex field of 3 or 6 digits with or without `#`, and an eyedropper where the browser has `EyeDropper`) serves folder colours and labels. It previews live and commits once, on pointer release, Enter or an eyedropper result; Escape closes and keeps what was committed. Arrow keys move 1 unit, Shift+arrows 10; touch targets are 44 px.
- **FR-CAT-2.** The catalog is written only through `catalog.service.ts`: re-read, three-way merge, `revision + 1`, `.bak` copy. A v1 catalog is still read and rewritten as v2; a build that only knows v1 opens a v2 catalog read-only, and a catalog with a version above 2 is read only; a damaged one is never overwritten, a banner offers restore from backup or a fresh start. If the catalog cannot be written, sorting still works.
- **FR-CAT-3.** On open, files that were moved or renamed outside NATA are found again by fingerprint (size plus three 64 KB samples); an ambiguous match asks the user. Each sort folder is a collection in the catalog; when another app changed one, NATA asks before it applies the change to the disk.
- **FR-CAT-4.** The filter is the top bar's Filter button (every screen size, in the grid and the single view alike). It opens a menu, as wide as its widest row however many folders there are, with rows of icons (five stars for a minimum rating; Picked / No flag / Rejected as a flag with a check, an outlined flag and a flag with a cross; label circles with a "Custom" one that matches any custom colour), the Unsorted chip, and a Folder row: the sort folders as chips in a one-line carousel you slide sideways (a photo sorted into any chosen folder stays; choosing a folder turns Unsorted off and the other way round). The button is accented and wears a dot while a filter is on, and while one is on the menu shows a Reset beside its title. The page itself shows no count or Reset (an empty result keeps its "Reset filters"). In the single view the left panel marks the photo; on a phone the row above the strip marks it instead (stars, Picked / No flag / Rejected, label circles, centred) and the Sort sheet holds only the folders. The filter is kept per project on this device, never in the catalog, and a removed folder leaves it. A photo that just left the filter by being marked stays in view until the user moves on.
- **FR-CAT-5.** The grid selects with click, `Shift`+click (range) and `Ctrl/Cmd+A` (all); `Esc` clears the selection. Sorting with a selection is one batch (FR-SORT-1). The grid and filmstrip are virtualized.

---

## 6. State & persistence model

### 6.1 Runtime state (in-memory)

Owned by the session engine, `createSession()` in [src/core/session/services/session.service.ts](../src/core/session/services/session.service.ts) (plain TypeScript; the React binding is `useSessionFacade`), as `SessionState`. The main fields:

| State | Meaning | Persisted? |
| --- | --- | --- |
| `photos: PhotoFile[]` | Scanned items, chronologically ordered (holds live handles, `File` objects, blob URLs). | No (rebuilt on open) |
| `currentIndex` | Index of the currently-viewed item. | Yes |
| `folders: SortFolder[]` | Sort folders (with live `dirHandle`). | Yes (handle-free subset) |
| `sortedPhotos: SortedMapping` | `{ fileName -> folderId }`. | Yes |
| `moveMode: "copy" \| "cut"` | Current mode (default `copy`). | Yes |
| `operations: SortOperation[]` | Handle-free operation log. | Yes (max 50) |
| `undoStack: UndoEntry[]` | Reversible actions (max 20). | **No** (in-memory only) |
| `rawPreviewUrls`, `isDecodingRaw` | RAW preview cache & decode flag. | No |
| `metadataByKey`, metadata cache | Lazily-extracted metadata. | Yes (metadata cache) |
| `filter`, `selectedKeys` | The catalog filter (per project, kept on this device) and the grid selection. | Filter on this device only; selection no |

### 6.2 Persisted schema — `.nata-sort-db.json`

Written inside the opened folder (older names are read as a fallback). Schema `version: "2.0"`. Shape (`CompleteProjectState`, see [src/core/db/stores/project-db.store.ts](../src/core/db/stores/project-db.store.ts) and [src/core/project/types/project.types.ts](../src/core/project/types/project.types.ts)):

```jsonc
{
  "version": "2.0",
  "folders": [
    { "id": "uuid", "name": "Keep", "shortcut": "1", "color": "bg-folder-1", "createdAt": 0 }
  ],
  "sortedPhotos": { "IMG_0421.CR2": "uuid" },   // keyed by file NAME
  "moveMode": "copy",
  "currentIndex": 0,
  "operations": [
    { "photoName": "IMG_0421.CR2", "folderId": "uuid", "folderName": "Keep",
      "mode": "copy", "success": true, "timestamp": 0 }
  ],
  "metadataCache": { "IMG_0421.CR2": { "fileSize": 0, "megapixels": 0, "dimensions": { "width": 0, "height": 0 }, "isVideo": false } },
  "collectionSnapshots": { "uuid": { "name": "Keep", "fileIds": [] } }, // optional; what NATA last wrote to the shared catalog
  "stats": { "totalPhotos": 0, "sortedCount": 0, "successOperations": 0, "failedOperations": 0 },
  "timestamp": 0
}
```

Key facts:

- **Mapping key is the file name**, not the array index — so ordering changes never corrupt assignments.
- `folders` in the DB is a **handle-free** subset (no `dirHandle`); handles are re-acquired at open time from the folder name.
- `operations` is capped at **50** (`MAX_OPERATIONS`); `SortOperation` holds **no** filesystem handles so it survives `JSON.stringify` intact.
- Writes are serialized through one promise chain; each write is `createWritable → write → close`.
- Metadata-cache writes are debounced (1.5 s) and flushed on unmount.

### 6.3 Load, validation, sanitization & reset

The database file lives in a user-writable folder and is therefore treated as **untrusted input**. On load ([src/core/db/stores/project-db.store.ts](../src/core/db/stores/project-db.store.ts)):

```mermaid
flowchart TD
    A[Read .nata-sort-db.json] -->|missing| Z[Return null → fresh DB<br/>normal on first open]
    A -->|read ok| B[JSON.parse]
    B -->|throws| C["Warn: 'Database corrupt, rebuilt' → copy aside, reset"]
    B -->|ok| D[isValidState shape check]
    D -->|invalid| E["Warn: 'Invalid database format, rebuilt' → copy aside, reset"]
    D -->|valid| F{version === '2.0'?}
    F -->|newer major| N[Left untouched; no saving]
    F -->|no| G["Warn: 'Database version X incompatible, rebuilt' → copy aside, reset"]
    F -->|yes| H[sanitizeState]
    H --> I[Restore session]
```

`sanitizeState` guarantees, on every load:

| Guard | Bound / behaviour |
| --- | --- |
| Prototype-pollution keys | `__proto__`, `constructor`, `prototype` stripped via `safeRecord()` into null-prototype objects. |
| `sortedPhotos` size | ≤ 100 000 entries (`MAX_SORTED_ENTRIES`); non-string values dropped. |
| `metadataCache` size | ≤ 100 000 entries (`MAX_METADATA_ENTRIES`); non-object values dropped. |
| `folders` count | ≤ 1 000 (`MAX_FOLDERS`); entries lacking string `id`/`name`, or whose name is not one plain segment (empty, `.`/`..`, > 255 characters, a separator or control character), dropped; colours normalized (old Tailwind classes mapped). |
| `collectionSnapshots` | ≤ 1 000 snapshots (`MAX_FOLDERS`), each with a string `name` and ≤ 100 000 string `fileIds` (`MAX_COLLECTION_FILES`); others dropped. |
| `operations` | Sliced to the last 50. |
| `moveMode` | Coerced to `"cut"` only if exactly `"cut"`, else `"copy"`. |
| `currentIndex` | Coerced to a finite, non-negative integer, else `0`. |

**Reset conditions** (each copies the unreadable file aside, then resets to a fresh DB with a visible warning, never throwing): invalid JSON, invalid shape, or an older version ≠ `2.0`. A missing file is silent (first open). A file from a newer major version is left untouched and NATA does not save over it; if the copy-aside fails the file is not replaced either.

**On restore**, additionally: sort folders whose directory no longer exists on disk are skipped (with a toast), and any mapping pointing at a missing folder is dropped. `currentIndex` is clamped to the current photo count.

> Deleting `.nata-sort-db.json` fully resets the project; the app recreates it on the next open.

---

## 7. Keyboard shortcuts

Sort, navigation and undo shortcuts are handled in [src/features/viewer/components/ContentViewer/hooks/useViewerKeys.ts](../src/features/viewer/components/ContentViewer/hooks/useViewerKeys.ts) and catalog marks in [useEditorKeys.ts](../src/features/editor/components/EditorView/hooks/useEditorKeys.ts) (the key table is [catalog-marks.ts](../src/shared/lib/catalog-marks.ts)); all are **ignored while typing** in an `<input>`, `<textarea>`, or `contenteditable` element, and inside an open modal dialog. The full list is in Settings → Shortcuts (also opened with `?`).

| Key | Action | Notes |
| --- | --- | --- |
| `1`–`9` (default) | Assign current file to the folder bound to that key | Only bound if a folder holds that shortcut; a folder's key can be rebound (FR-SORT-1a). |
| `→` | Next file | Clamped at the last index. |
| `←` | Previous file | Clamped at index 0. |
| `Space` | Next file | `preventDefault` (no page scroll). |
| `U` / `u` | Jump to next unsorted file | Wraps around; no-op if all sorted. |
| `Ctrl+Z` / `Cmd+Z` | Undo last sort | `preventDefault`; no-op if the undo stack is empty. |
| `P` / `X` | Mark the current file Pick / Reject | Catalog flag; pressing it again clears it. |
| `Shift+0`–`Shift+5` | Set rating 0–5 | Catalog rating. |
| `Shift+6`–`Shift+9` | Set colour label red / yellow / green / blue | Catalog label (purple from the panel). |
| `Ctrl/Cmd+A` | Select all (grid) | `Shift`+click selects a range; `Esc` clears the selection. |
| `?` | Open the shortcut guide | Settings → Shortcuts. |
| `Ctrl/Cmd+,` | Open Settings | |

Additional (non-keyboard) input methods: click folder buttons in the sidebar/mobile one-tap row to assign; click desktop chevrons or swipe (≥ 50 px) to navigate. Arrow-up and arrow-down are reserved (not usable as folder keys). The Shortcuts tab is not offered in the phone layout.

---

## 8. RAW & video preview — summary matrix

| Item type | Preview source | Fallbacks / limits |
| --- | --- | --- |
| Standard raster / vector / ICO | Blob URL in `<img>` | Object URL recreated + retried up to 2× on decode error. |
| Video (previewable) | Blob URL in `<video controls>` | Playback subject to OS/browser codecs; no transcoding. |
| RAW | Largest embedded JPEG preview (≥ 800 px = "sharp"), re-encoded ≤ 2048 px | Else `libraw-wasm` half-size AHD sRGB decode (≤ 80 MB), 20 s timeout, all-white check, worker terminated. Else smaller embedded preview. Else "Preview unavailable". Failures are not retried while the folder is open. |
| HEIC/HEIF | None (non-previewable) | "Preview unavailable" placeholder; still sortable. |

---

## 9. Viewer & UI states

| State | Trigger | Presentation |
| --- | --- | --- |
| **Empty / pick-folder** | `totalPhotos === 0` | Welcome view with an "Open folder" button and drop hint, a note that Chrome/Edge/Opera is required and files never leave the device, and the recent projects. |
| **Loading** | Directory scan / date extraction in progress | Button shows a loading label; status messages show *"Loading project folder…"* and *"Reading photo dates N/total…"*. |
| **Viewer — image** | Current item is a previewable image | `<img>` with a spinner until loaded; badge shows format label and the folder or unsorted status. |
| **Viewer — video** | Current item is a video | Native `<video controls>`. |
| **Viewer — RAW decoding** | Current RAW being decoded | Spinner + *"Decoding RAW…"* / *"Reading the camera sensor, please wait"*. |
| **Viewer — preview unavailable** | Non-previewable (HEIC, RAW with no preview) | File icon + format label + *"Preview unavailable"*. |
| **All sorted** | `totalPhotos > 0 && unsortedCount === 0` | Success banner: *"All N photos are sorted"*. |
| **Error** | Recoverable error | Error message; toasts via the status store. |
| **Fatal error** | Uncaught render error | `GlobalErrorBoundary` fallback (the app is wrapped in it in `AppProviders`). |
| **Filter matches nothing** | A filter is on and no photo passes | "No photos match" with a Reset action; the photos are untouched. |

---

## 10. Status toasts (status store)

Transient status is managed by a Zustand store ([src/shared/stores/status.store.ts](../src/shared/stores/status.store.ts)) and surfaced by `StatusIndicator` and `ActivityIndicator`:

- At most **3** statuses kept at once; an identical repeat replaces the earlier one.
- File-activity messages (icon `file`/`db`, not errors) show in the activity indicator and clear after **3 s** (`SUCCESS_MS`); everything else, and every failure, is a toast that the user can dismiss. `loading` messages persist until cleared (`clearStatus`).
- Status types are `idle`, `loading`, `success`, `info`, `error`; each carries an icon hint (`folder`, `file`, `db`, `save`).

---

## 11. Error states & user-facing messages

All user-facing copy is localized (English and Indonesian, `locales/{en,id}.json`); the English text is shown here. Representative messages by area:

| Area | Condition | Message (English) |
| --- | --- | --- |
| Platform | No File System Access API | *"Your browser does not support the File System Access API"* |
| Open | Load failed (non-abort) | *"Failed to load project"* (toast) + the underlying error message. |
| Open | User cancelled picker | *(silent — no error)* |
| Open | Restored folder missing on disk | *"Folder {name} not found, skipped"* |
| Folder add | Empty name | Defaults to an auto-name, otherwise validated; *"Folder name cannot be empty"* otherwise. |
| Folder add | Illegal name | *"Folder name can’t contain \ / : * ? " < > | or control characters"* |
| Folder add | Trailing dot/space | *"Folder name cannot end with a dot or space"* |
| Folder add | Reserved device name | *""{name}" is a system-reserved name"* |
| Folder add | Too long (> 200) | *"Folder name can be at most 200 characters"* |
| Folder add | `.` or `..` | *"Invalid folder name"* |
| Folder add | Duplicate | *"Folder "{name}" already exists"* |
| Folder add | Create failed | *"Failed to create folder: {error}"* |
| Folder remove | Delete failed | *"Failed to delete folder: {error}"* |
| Folder remove | Other files inside | *"Folder "{name}" still holds {count} other items, so it was kept on disk"* |
| Folder add | Directory already exists | *"A folder named "{name}" already exists in the project"* |
| Sort | Missing target folder | *"Target folder not found"* |
| Sort | Copy/move failed | *"Failed to process the file"* / *"Failed to process {count} files"* (toast). |
| Undo | Part of the entry failed | *"Some undos failed ({count})"* |
| Undo | Reversal failed | *"Could not undo the last action"* |
| DB | Corrupt JSON | *"Database corrupt, rebuilt"* (and the toast names the copy kept aside) |
| DB | Invalid shape | *"Invalid database format, rebuilt"* |
| DB | Version mismatch | *"Database version {version} incompatible, rebuilt"* |
| DB | Save failed | *"Failed to save data"* / *"Failed to update folders"* / *"Failed to update mode"* |

---

## 12. Folder-name validation

User-entered sort-folder names are validated by [src/core/folders/helpers/folder-name.helpers.ts](../src/core/folders/helpers/folder-name.helpers.ts) (`validateFolderName`) as **defense-in-depth** on top of the File System Access API's own path-segment rejection. A name is rejected if it:

- is empty (after trim), or exceeds **200** characters;
- equals `.` or `..`;
- contains a path separator or Windows-reserved punctuation `\ / : * ? " < > |`, or any ASCII control character (U+0000–U+001F);
- ends with a `.` or a space;
- matches a reserved DOS/Windows device name (`CON`, `PRN`, `AUX`, `NUL`, `COM1`–`COM9`, `LPT1`–`LPT9`), with or without an extension.

Spaces and hyphens are allowed. Duplicate names (case-insensitive) are rejected separately in the add flow.

---

## 13. Non-goals

NATA deliberately does **not**:

1. **Upload or transmit** files, metadata, or telemetry anywhere. There is no backend for user data and no network egress of file contents.
2. **Recurse** into sub-folders — only the top level of the opened folder is scanned.
3. **Edit, rename, rotate, crop, or transcode** files. The only mutations are copy/move into sort folders and creation/removal of sort folders.
4. **Delete source files** except as the removal side of a Cut move, or the copies NATA itself put in a sort folder the user explicitly removes (a Cut file is moved back to the opened folder; other files in that folder are left alone).
5. **Support non-Chromium browsers.** Firefox/Safari lack `showDirectoryPicker` and are unsupported.
6. **Provide multi-folder, multi-tab, or cloud sync** sessions. One opened folder at a time; state lives only in that folder's database.
7. **Guarantee playback** of every video container/codec — that depends on the OS/browser decoders.
8. **Persist the undo stack** across reloads — undo is a within-session convenience only.
9. **Act as a general file manager** (no search, keywords or tags; rating, colour label and pick/reject flag were added in 2.8.0, so "no ratings" was removed then).
10. **Impersonate** any device or produce authoritative records; the operation log is a convenience audit trail, not a tamper-proof ledger.

---

## 14. Acceptance criteria

Each feature is accepted when its criteria hold. IDs cross-reference [§5](#5-functional-requirements).

### Folder opening & scanning (5.1)

- [ ] Opening a folder with mixed content lists **only** top-level supported images/videos; sub-folders, unsupported files, and `.nata-sort-db.json` are excluded.
- [ ] Cancelling the picker returns to the empty state with **no** error shown.
- [ ] Opening a second folder revokes prior blob URLs and clears the undo stack and queues.
- [ ] An empty or all-unsupported folder keeps the pick-folder empty state.

### Chronological ordering (5.2)

- [ ] Files with EXIF/video capture dates appear oldest-first; files without a date fall back to mtime; equal keys break ties by name deterministically.
- [ ] Re-opening the same folder does not re-read dates for cached files (fast open).

### Sorting — Copy/Cut (5.3)

- [ ] Default mode is **Copy**; a copied file appears in the target folder while the original remains in the root.
- [ ] In **Cut** mode the file is moved (absent from the root, present in the target) and its handle re-acquired.
- [ ] A successful sort auto-advances to the next file and persists to the DB; a failed sort logs a failure and does **not** advance.
- [ ] Holding a shortcut key does not drop or interleave DB writes.

### Filename collisions (5.4)

- [ ] Sorting a file whose name already exists in the target writes `name_1.ext` (then `_2`, …) and never overwrites the existing file.
- [ ] The undo entry references the actually-written name.

### Undo (5.5)

- [ ] `Ctrl/Cmd+Z` after a Copy deletes the duplicate; after a Cut restores the file to the root under its original name.
- [ ] Undo removes the mapping, restores the original index, and persists.
- [ ] The undo stack never exceeds 20 entries and is empty after a folder reload.
- [ ] Removing a folder purges undo entries and mappings for it; undo then cannot reference it.

### Navigation & jump-to-unsorted (5.6)

- [ ] Arrows/Space/buttons/swipe move within bounds and clamp at both ends.
- [ ] `U` lands on the next unsorted file (wrapping); with everything sorted it is a no-op.
- [ ] Swipes below 50 px do not navigate; shortcuts do nothing while a text field is focused.

### Metadata (5.7)

- [ ] Metadata is extracted for the current file and its neighbours only, reading ≤ 2 MB for images.
- [ ] The panel shows available EXIF/video fields; missing fields show *None*.
- [ ] Extraction failure yields default metadata without crashing; video metadata degrades gracefully if the mediainfo WASM is unavailable.

### RAW & video preview (5.8)

- [ ] A RAW with an embedded preview ≥ 800 px shows a sharp preview quickly; the cached preview's longest side is ≤ 2048 px.
- [ ] A RAW without a sharp preview and ≤ 80 MB attempts a `libraw` decode bounded by a 20 s timeout; failures show "Preview unavailable" and are not retried automatically.
- [ ] Files > 80 MB never trigger a full sensor decode.
- [ ] Videos play in a native controls player; HEIC shows the preview-unavailable placeholder yet remains sortable.

### Persistence (5.9 / §6)

- [ ] `.nata-sort-db.json` (version `2.0`) is created on first open and updated after each change.
- [ ] A corrupt/invalid/incompatible DB is reset with a visible warning and never throws.
- [ ] On load, prototype-pollution keys are stripped and collection sizes are bounded per the sanitization table.
- [ ] Deleting the DB file resets the project; a folder removed on disk is skipped and its mappings dropped.

### PWA & offline (5.10)

- [ ] The app installs as a PWA and its shell loads offline via the service worker.
- [ ] A new version waits for **Reload** or **Later**; the SW is registered without an inline script (CSP intact).

### Catalog marks, filter & grid (5.13)

- [ ] `Shift+1`–`Shift+5`, `Shift+6`–`Shift+9`, `P` and `X` set the mark and write `.creative-suite.json`; the same key again clears it; nothing is written to `.nata-sort-db.json`.
- [ ] The filter bar narrows grid and filmstrip, and `←`/`→`/`U` stay inside the filtered view.
- [ ] Sorting a multi-selection files all of it in one batch and one `Ctrl/Cmd+Z` undoes it.

### Theming & responsive (5.11 / 5.12)

- [ ] Theme defaults to dark, toggles between light and dark, and persists under `nata-sort-theme`.
- [ ] From 720 px the left panel sits beside the canvas (details panel docked from 1080 px); below it the layout stacks with a fixed bottom action bar and swipe navigation.
- [ ] Navigation and folder buttons expose `aria-label`s and the app is fully keyboard-operable.

---

## 15. Constants & limits reference

| Constant | Value | Where | Meaning |
| --- | --- | --- | --- |
| `MAX_UNDO` | 20 | [project.constants.ts](../src/core/project/constants/project.constants.ts) | Max reversible sorts (in-memory). |
| `METADATA_CONCURRENCY` | 8 | [project.constants.ts](../src/core/project/constants/project.constants.ts) | Parallelism for chronological ordering. |
| `METADATA_PERSIST_DEBOUNCE_MS` | 1500 ms | [project.constants.ts](../src/core/project/constants/project.constants.ts) | Debounce for metadata-cache writes. |
| Swipe threshold | 50 px | [zoom.constants.ts](../src/features/viewer/constants/zoom.constants.ts) | Minimum horizontal swipe to navigate. |
| Image decode retries | 2 | [usePhotoLoad.ts](../src/features/viewer/components/ContentViewer/hooks/usePhotoLoad.ts) | Object-URL recreation retries. |
| `MAX_HEADER_BYTES` | 2 MB | [metadata.ts](../src/core/media/services/metadata.service.ts) | Image header slice for EXIF. |
| `MAX_FULL_DECODE_BYTES` | 80 MB | [raw-decoder.ts](../src/app/platform/raw-decoder.ts) | Above this, skip full RAW decode. |
| `SHARP_PREVIEW_MIN_WIDTH` | 800 px | [raw-decoder.ts](../src/app/platform/raw-decoder.ts) | Embedded preview "sharp" threshold. |
| `MAX_CANDIDATE_BYTES` | 40 MB | [raw-decoder.ts](../src/app/platform/raw-decoder.ts) | Cap per embedded-JPEG candidate. |
| `MAX_PREVIEW_DIM` | 2048 px | [raw-decoder.ts](../src/app/platform/raw-decoder.ts) | Cached preview longest side. |
| `LIBRAW_TIMEOUT_MS` | 20 000 ms | [raw-decoder.ts](../src/app/platform/raw-decoder.ts) | Per-libraw-op timeout. |
| `DB_VERSION` | `"2.0"` | [project-db.service.ts](../src/core/db/stores/project-db.store.ts) | DB schema version. |
| `MAX_OPERATIONS` | 50 | [project-db.service.ts](../src/core/db/stores/project-db.store.ts) | Persisted operation-log length. |
| `MAX_SORTED_ENTRIES` | 100 000 | [project-db.service.ts](../src/core/db/stores/project-db.store.ts) | Mapping size bound on load. |
| `MAX_METADATA_ENTRIES` | 100 000 | [project-db.service.ts](../src/core/db/stores/project-db.store.ts) | Metadata-cache size bound on load. |
| `MAX_COLLECTION_FILES` | 100 000 | [project-db.service.ts](../src/core/db/stores/project-db.store.ts) | File ids per collection snapshot on load. |
| `MAX_FOLDERS` | 1 000 | [project-db.service.ts](../src/core/db/stores/project-db.store.ts) | Folder count bound on load. |
| Folder name max length | 200 | [folder-name.ts](../src/core/folders/helpers/folder-name.helpers.ts) | Max folder-name characters. |
| Status toasts kept | 3 | [status.store.ts](../src/shared/stores/status.store.ts) | Max concurrent toasts. |
| `SUCCESS_MS` | 3 s | [status.store.ts](../src/shared/stores/status.store.ts) | Activity-message success auto-dismiss. |
| PWA cache file cap | 4 MB | vite PWA config | Covers ~1.3 MB libraw WASM. |
| `MAX_RECENT` | 30 | [recent-projects.ts](../src/core/recent/services/recent.service.ts) | Recent projects kept. |
| Folder colours | 7 presets + custom | [project.constants.ts](../src/core/project/constants/project.constants.ts) | `bg-folder-1` … `bg-folder-7`, or a custom colour stored as canonical `#rrggbb`; `bg-folder-8` is legacy (still read and shown, the neutral fallback, no longer offered). Legacy Tailwind palette classes in old DBs are mapped on load. |

---

## 16. AI-agent (MCP) server

NATA ships an optional [MCP](https://modelcontextprotocol.io) server so an AI agent can sort through the open tab. It is off by default and desktop only (Settings → MCP, switch "Allow AI agents to control NATA"); nothing is uploaded.

- **FR-MCP-1.** The server (`mcp/server.ts`, packed by `bun run build` as `dist/mcp` and served at `/mcp`; run with `npx -y <app address>/mcp`) needs Node 24+ and declares `ws` as its one runtime dependency. It reaches the tab over a loopback WebSocket on port `41174` (`NATA_MCP_PORT` to change it); only NATA's own origins (and `NATA_MCP_ORIGINS`) may connect, one tab at a time. The CSP `connect-src` allows exactly `ws://127.0.0.1:41174` and `ws://localhost:41174`.
- **FR-MCP-2.** Tools: `get_status`, `list_folders`, `list_photos`, `set_marks`, `plan_sort`, `sort_photos`, `set_move_mode`, `create_folder`, `delete_folder`, `undo`; resource `nata://project`; prompts "Sort by rating" and "Separate rejected photos". Calls act through the open tab like the buttons and shortcuts, so the screen updates and Undo works.
- **FR-MCP-3.** Cut, deleting a sort folder and sorting more than 20 photos at once need the user's confirmation (an MCP elicitation prompt in the agent); if the agent cannot ask, they are refused. A call times out after 120 s (`MCP_CALL_TIMEOUT_MS`).
- **FR-MCP-4.** Every call is logged in `.nata-sort-mcp-log.jsonl` in the project folder (the last 1 000 lines).
- **FR-MCP-5.** Without a tab, `list_folders`, `list_photos` and `set_marks` also work on a project folder on disk (`project_path`); `set_marks` takes a label of `red`, `yellow`, `green`, `blue`, `purple`, `none` or a lowercase `#rrggbb`; marks are written to the shared catalog with the same engine code as the app. Sorting always needs the tab.

---

*NATA is fully client-side: your files never leave your machine. See [SECURITY.md](SECURITY.md) for the security posture and [DEPLOYMENT.md](DEPLOYMENT.md) for hosting.*
