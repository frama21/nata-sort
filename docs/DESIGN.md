# Software Design — NATA

The design decisions and rationale behind NATA, a 100% client-side photo
& video sorter that runs entirely in a Chromium browser. This document explains
*why* the code is shaped the way it is, not just what it does.

Version 2.12.0 · Last updated 2026-12-24 · Status: Living document

> **Guiding principles.** This document and the codebase follow six code principles — **Clean Code**, **YAGNI**, **DRY**, **KISS**, **Semantic** naming/HTML, and **A11y** (accessibility). Every design decision here is weighed against them: the simplest workable mechanism (KISS), no speculative abstraction (YAGNI), and shared helpers over duplication (DRY). Full definitions: **[PRINCIPLES.md](PRINCIPLES.md)**.

> Related documents: [ARCHITECTURE.md](ARCHITECTURE.md) (structural map),
> [TDD.md](TDD.md) (test design & verification), [SECURITY.md](SECURITY.md)
> (threat model & controls). This document cross-links to those where a decision
> has security or testing consequences.

---

## Table of contents

1. [Design goals & constraints](#1-design-goals--constraints)
2. [Design principles](#2-design-principles)
3. [Key design decisions (ADRs)](#3-key-design-decisions-adrs)
4. [Design patterns used](#4-design-patterns-used)
5. [Core algorithms](#5-core-algorithms)
6. [Concurrency & race-condition handling](#6-concurrency--race-condition-handling)
7. [Error handling & resilience](#7-error-handling--resilience)
8. [Extensibility: adding a new format](#8-extensibility-adding-a-new-format)
9. [Trade-offs & known limitations](#9-trade-offs--known-limitations)

---

## 1. Design goals & constraints

NATA exists to do one thing well: let a photographer flip through the
top-level images and videos in a local folder, in the order they were taken, and
fan them out into destination sub-folders with single-key shortcuts — without
any file ever leaving the machine.

### 1.1 Goals

| # | Goal | How it shapes the design |
|---|------|--------------------------|
| G1 | **Privacy by construction** — nothing is uploaded, ever. | No backend for user data, no telemetry, no network egress. Everything runs against the [File System Access API](https://developer.mozilla.org/docs/Web/API/File_System_Access_API). |
| G2 | **Fast, keyboard-driven sorting.** | Each folder's key (default `1`–`9`) assigns to it; `Space`/arrows navigate; `U` jumps to the next unsorted; `Ctrl/Cmd+Z` undoes. See [`useViewerKeys.ts`](../src/features/viewer/components/ContentViewer/hooks/useViewerKeys.ts). |
| G3 | **Chronological review.** | Files are ordered by capture date (EXIF / QuickTime), not by name or filesystem order. |
| G4 | **Safe file operations.** | Copy is the default; collisions never overwrite; every sort is undoable. |
| G5 | **Resilient sessions.** | Work survives a reload: state is auto-persisted to a JSON DB *inside* the opened folder. |
| G6 | **Broad format support.** | Standard raster, RAW, HEIC, TIFF, JPEG 2000, SVG, video, ICO — see [`core/media/constants/`](../src/core/media/constants) (lookups in [`file-formats.helpers.ts`](../src/core/media/helpers/file-formats.helpers.ts)). |
| G7 | **Installable & offline.** | PWA with a Workbox service worker precaching JS, CSS, HTML, WASM, SVG, PNG, ICO and fonts; updates wait for the user to press Reload (a slim bar under the top bar, no Later); install lives in Settings → About. |

### 1.2 Constraints

- **Chromium-only.** The File System Access API (`window.showDirectoryPicker`,
  `FileSystemFileHandle.move()`) is unavailable in Firefox and Safari. This is a
  hard platform constraint, surfaced to the user with a clear message rather than
  a silent failure.
- **Browser sandbox.** No Node APIs, no direct disk access outside the handles
  the user grants. All heavy lifting (RAW decode, video parsing) must run in
  WASM or Web Workers inside the page.
- **Strict CSP with cross-origin isolation.** `script-src 'self'
  'wasm-unsafe-eval'` — no inline scripts, no `eval`. This constrains how the
  service worker is registered and how WASM is loaded (see
  [SECURITY.md](SECURITY.md)).
- **One screen, thin routing.** The product is one screen. React Router serves it at `/`
  (the start screen, [`welcome/routes.ts`](../src/features/welcome/routes.ts)) and at
  `/project/:projectId?` ([`project/routes.ts`](../src/features/project/routes.ts)), so a refresh
  can reopen a project. Both routes share the screen key `sorter` and one session, so the start
  screen swaps for the workspace in place, with no page transition; unknown paths show a
  not-found page.
- **Top-level, non-recursive scan.** By deliberate scope, only files directly in
  the opened folder are sorted; the destination sub-folders are created inside
  that same folder.

### 1.3 Non-goals

- No cloud sync, accounts, sharing, or server-side storage of user content.
- No editing/retouching — this is a *sorter*, not an editor.
- No recursive/tree traversal of nested folders.
- No cross-browser polyfilling of the File System Access API.

---

## 2. Design principles

- **Local-first & offline-first.** The network is optional; the app is fully
  functional with the machine unplugged.
- **The filesystem is the source of truth.** The DB is a convenience cache of
  *decisions*, not the canonical copy of the files. If the DB is lost, the sorted
  files remain sorted.
- **Fail soft, never throw at the user.** Metadata extraction, RAW decode, DB
  load — every fallible subsystem degrades gracefully and returns a safe default.
- **Untrusted-input mindset for local data too.** The DB file and user-entered
  folder names are treated as untrusted (they live in a folder anyone with write
  access can tamper with). See [`project-db.store.ts`](../src/core/db/stores/project-db.store.ts) and
  [`folder-name.helpers.ts`](../src/core/folders/helpers/folder-name.helpers.ts).
- **Stable keys over positional indices.** File *names* — not array positions —
  anchor every persisted relationship.
- **Serializable state, ephemeral handles.** Anything written to disk holds no
  live object references; handles are re-acquired on load.

---

## 3. Key design decisions (ADRs)

Each decision below follows a lightweight ADR shape: **Context / Decision /
Rationale / Alternatives / Trade-offs.**

### ADR-1 — Local-first, no backend for user content

**Context.** Photographers routinely handle sensitive or unpublished work.
Uploading photos to sort them is a privacy and bandwidth non-starter, and it
would require a server, storage, and a trust relationship.

**Decision.** Process everything in the browser via the File System Access API.
The only server that exists is a tiny static file host (see [ADR-12](#adr-12--single-container-nginx-configured-in-the-dockerfile-bun-build-stage-only))
that ships the app bundle and never receives user files.

**Rationale.**
- Zero network egress for user data is a *structural* guarantee, not a policy
  promise — the code simply has no upload path.
- Enables the strict CSP (`connect-src 'self' blob: data:`, plus the loopback WebSocket
  of the opt-in MCP bridge, `ws://127.0.0.1:41174` / `ws://localhost:41174`) and
  cross-origin isolation, because the app legitimately never talks to third-party origins.
- Makes the PWA/offline story trivial: there is no server round-trip to be
  offline *from*.

**Alternatives considered.**
- *Client uploads to a backend that sorts server-side* — rejected: privacy,
  cost, latency, and it defeats the whole premise.
- *A local Electron/Tauri desktop app* — rejected: heavier distribution, native
  build matrix, and the browser already exposes exactly the file primitives
  needed.

**Trade-offs.** Locks the product to Chromium browsers; no multi-device sync; the
user must re-grant folder access per session (a browser security feature, not a
bug).

---

### ADR-2 — A headless session as controller instead of a heavier state library

> **Updated 2026-12-20.** This decision started as one ~2,000-line React hook
> (`useFileSystem`). The same idea now lives in a framework-free session in the engine
> (`src/core/session`), itself split into one service per topic; the hook is gone. The
> reasoning below still holds.

**Context.** The app has substantial, interlocking runtime state: the photo list,
current index, folders, the sort mapping, move mode, the operation log, an undo
stack, RAW preview URLs, decode/metadata queues, and a set of directory handles.

**Decision.** Concentrate all of it in one controller,
[`createSession()`](../src/core/session/services/session.service.ts) (pure TypeScript, no React). That
file only composes about twenty topic services in `src/core/session/services` (project open, scan and
lifecycle; assign and undo; folders and selection; navigation; marks and the shared catalog; collections;
RAW previews and thumbnails; metadata; notices), which share a context: immutable state in a tiny vanilla
store (`set`, coalesced `subscribe`, and `watch(deps, run)` for what effects used to do), actions, and
events for what only the platform can do (haptics, revoking blob URLs). Work in flight (directory
handles, decode and metadata queues, the in-flight sort keys) lives in one runtime object (`rt`, made by
`createRuntime`), outside the state. [`useSessionFacade`](../src/app/binding/useSessionFacade.ts) is the only React
part: one session per mounted page, state read with `useSyncExternalStore`, handed to
[`ProjectPage.tsx`](../src/features/project/pages/ProjectPage.tsx) as the `session` prop, which
`EditorView.tsx` wires into presentational components. The global Zustand stores in
[`src/shared/stores`](../src/shared/stores) hold only cross-cutting UI state
(toasts in [`status.store.ts`](../src/shared/stores/status.store.ts), view mode,
settings dialog, PWA update, MCP), never the sort state.

**Rationale.**
- The state is genuinely *local to one feature* — there is one view and one
  workflow. A global store (Redux/Zustand for everything) would add ceremony
  without decoupling anything.
- Handles and queues (`rt.rootHandle`, `rt.folderDirHandles`, `rt.rawDecodeQueue`,
  `rt.metaQueue`) must **not** trigger re-renders, so they stay outside the state. A
  reducer/store would push us toward serializing things that must stay ephemeral.
- With no React in it, the session runs without a DOM: the unit tests drive it
  directly, and the engine code it uses is shared with the MCP server's tab-less mode
  (`mcp/disk.ts` over `mcp/node-folder.ts`).
- Zustand *is* used where a store earns its keep: cross-cutting toasts that must
  be triggerable from non-React code (the app turns engine notices into
  `addStatus`/`clearStatus` calls).

**Alternatives considered.**
- *Redux Toolkit / Zustand for the whole app* — rejected: the state is not shared
  across distant parts of a tree; the session already provides a clean interface
  (`FileSystemHook`).
- *`useReducer`* — rejected: many transitions are async and touch handles; a
  reducer would fragment the async orchestration awkwardly.
- *One big React hook* — the original shape; moved into a session with no React
  dependency.
- *React Context provider* — unnecessary; the single consumer is the sorter page.

**Trade-offs.** The session still centralizes a lot, though no one file holds it any more. Mitigated by pure
file helpers in [`file-ops.service.ts`](../src/core/files/services/file-ops.service.ts)
(`getUniqueFileName`, `writeFileTo`, `moveFileHandle`, `applyAssign`) that are
trivially testable in isolation, and by pushing
DB/EXIF/catalog logic into the project and media engines. See [TDD.md](TDD.md) for how the pure helpers
are unit-tested apart from React.

---

### ADR-3 — Sort mappings keyed by file NAME, not array index

**Context.** Sorting decisions must persist across reloads. The naive key is the
photo's position in the list — but the list is re-sorted chronologically on every
open, files get moved out (cut mode), and the DB is reloaded independently.

**Decision.** The stable key is the **file name** (`PhotoFile.key === name`).
`SortedMapping` is `{ [fileName]: folderId }`, and the metadata cache is keyed the
same way. Array indices (`PhotoFile.id`, `currentIndex`) are treated as
*ephemeral view state* only.

```ts
// src/core/project/types/project.types.ts
export interface SortedMapping {
  [photoKey: string]: string; // fileName -> folderId
}
```

**Rationale.**
- Chronological ordering means index `N` is not stable between sessions; a name
  is.
- On reload, restoring "which photos were sorted where" is a simple name lookup,
  independent of scan order — see the restore step in the session's `openProject`.
- The metadata cache reuses the same key, so a folder that was opened before
  loads its capture dates instantly.

**Alternatives considered.**
- *Index-based keys* — rejected: breaks the moment the list re-sorts or a file is
  removed; the DB `2.0` schema bump exists precisely to move away from this
  (see the `DB_VERSION` comment in [`project-db.store.ts`](../src/core/db/stores/project-db.store.ts)).
- *Content hash keys* — rejected: hashing every file on open is expensive and
  unnecessary for a single-folder, name-unique namespace.

**Trade-offs.** Two files with the same name can't coexist in one source
folder anyway (the OS forbids it), so name collisions in the *source* are a
non-issue. Collisions in the *target* are handled separately by
`getUniqueFileName` (see [ADR-4](#adr-4--fully-serializable-operation-log-with-no-handles)
and [§5.2](#52-collision-safe-naming--getuniquefilename)). Renaming a file
outside the app orphans its mapping — an acceptable edge case that self-heals on
the next scan.

---

### ADR-4 — Fully serializable operation log with no handles

**Context.** The app keeps a recent-operation log (max 50, persisted) and an undo
stack (max 20, in-memory). Both describe file operations. It is tempting to store
the live `FileSystemFileHandle` on each record for convenience.

**Decision.** `SortOperation` is a **flat, JSON-safe record** — it holds
`photoName`, `folderId`, `folderName`, `mode`, `success`, optional `error`, and
`timestamp`, and **no handles or `File` objects**.

```ts
// src/core/project/types/project.types.ts — "Intentionally holds NO FileSystem handles ...
// so it survives JSON.stringify intact."
export interface SortOperation {
  photoName: string; folderId: string; folderName: string;
  mode: MoveMode; success: boolean; error?: string; timestamp: number;
}
```

**Rationale.**
- The operation log is persisted into `.nata-sort-db.json`; a handle cannot be
  serialized to JSON and would silently corrupt the record.
- Keeping handles out of the log means the log can never leak a live capability
  or a stale reference — a security-relevant property (the log stores *what
  happened*, not *access to files*). See [SECURITY.md](SECURITY.md).
- The undo stack (`UndoEntry`) *does* need to act on files, so each of its items
  carries the minimum needed to *re-derive* handles at undo time (`photoKey`,
  `photoName`, `createdName`, `folderId`, `mode`; the entry adds an `anchorIndex`)
  and re-acquires handles from the directory on demand — it never caches a handle
  either. One entry covers one sort, a batch, or a reject (1..N items).

**Alternatives considered.**
- *Store handles for O(1) undo* — rejected: unserializable, and handles can go
  stale after `move()`; re-acquiring by name is cheap and always correct.

**Trade-offs.** Undo must re-`getFileHandle` by name (one extra async call);
negligible cost for a large gain in robustness.

---

### ADR-5 — Single-writer DB promise chain

**Context.** Every mutation (assign, undo, folder add/remove, mode change,
metadata cache) is a **read-modify-write** of the same `.nata-sort-db.json`.
Holding down a `1`–`9` shortcut fires assignments faster than a write completes.
Concurrent read-modify-writes interleave and silently drop updates
(last-writer-wins on a stale read).

**Decision.** Funnel **all** DB writes through one serialized promise chain
(`enqueue()` in [`db-session.store.ts`](../src/core/db/stores/db-session.store.ts)). Every mutating DB function in
[`project-db.store.ts`](../src/core/db/stores/project-db.store.ts) wraps its body in `enqueue()`.

```ts
let writeChain: Promise<unknown> = Promise.resolve();

const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
  const run = writeChain.then(task, task); // run after prior task, success or fail
  writeChain = run.then(() => undefined, () => undefined); // keep chain alive
  return run;
};
```

**Rationale.**
- Guarantees strict serialization: each task reads the file *after* the previous
  task has closed its write, so no update is computed on stale state.
- `then(task, task)` runs the next task whether the previous one resolved or
  rejected — one failed write cannot wedge the queue.
- Reassigning `writeChain` to a swallow-errors continuation prevents an
  unhandled rejection from poisoning the chain.

**Alternatives considered.**
- *A mutex/lock library* — rejected: a two-line promise chain is simpler and has
  no dependency.
- *Debounce writes* — used *additionally* for metadata (a 1500 ms debounce in the
  session's metadata service) but insufficient alone for correctness: debouncing can still overlap and
  drops intermediate operation records that must be logged.
- *Web Locks API* — rejected: heavier, and cross-tab locking isn't the problem
  here (a single tab holds the directory handle).

**Trade-offs.** Writes are strictly sequential, so throughput is bounded by disk
write latency. In practice each write is a small JSON blob and the chain drains
faster than a human can sort. See [§6](#6-concurrency--race-condition-handling).

---

### ADR-6 — Embedded-JPEG-first RAW strategy, libraw as fallback

**Context.** RAW files (CR2/CR3, NEF, ARW, RAF, …) can't render in an `<img>`.
Full sensor decoding via LibRaw is slow, memory-hungry, and — in the
shipped version — flaky (see [ADR-9](#adr-9--the-libraw-worker-patch--superseded-by-adr-13)). But
almost every camera embeds a full- or near-full-resolution JPEG preview inside
the RAW.

**Decision.** In [`raw-decoder.ts`](../src/app/platform/raw-decoder.ts) (the browser's `DecoderPort`), the
default is the **largest embedded JPEG preview** and nothing else (`decodeRawImage`); it reports whether the
preview is *sharp* (≥ `SHARP_PREVIEW_MIN_WIDTH` = 800 px). The slow libraw decode runs only when asked for
(`{ full: true }`), and never for files over `MAX_FULL_DECODE_BYTES` (80 MB). The session asks for it in two
cases ([`raw-preview.service.ts`](../src/core/session/services/raw-preview.service.ts)): the photo in view has a
preview that is not sharp and has stayed put for `FULL_RAW_DELAY_MS` (250 ms), or the user zoomed past fit
(`requestFullRaw`). The embedded preview stays on screen meanwhile and remains the fallback.

```ts
const embedded = await extractEmbeddedPreview(file);
const sharp = embedded !== null && embedded.width >= SHARP_PREVIEW_MIN_WIDTH;
if (opts?.full) {
  const full = await decodeFull(file, embedded?.width ?? 0); // a wide JPEG re-read bigger, else libraw (≤ 80 MB)
  if (full) { if (embedded) URL.revokeObjectURL(embedded.url); return { url: full, sharp: true }; }
}
return embedded ? { url: embedded.url, sharp } : null; // whatever validated preview we found
```

**Rationale.**
- The embedded preview is both *faster* and usually *sharper* than a half-size
  sensor decode — best quality *and* best latency for the common case, and it needs no libraw worker.
- The full decode is deliberately configured half-size / AHD / sRGB and guarded
  by a 20 s timeout, an all-white-output check, and worker disposal — it is a
  reliability liability, so it runs as rarely as possible.
- The preview is re-encoded to a bounded JPEG (≤ `MAX_PREVIEW_DIM` = 2048 px; 512 px for filmstrip and grid
  thumbnails), so the RAW preview cache stays small even though the source slice can run to EOF. The scan, decode
  and encode run in a small worker pool ([`worker-pool.ts`](../src/app/platform/worker-pool.ts), 3 workers
  for previews and 2 for thumbnails) so the main thread stays free; without workers or `OffscreenCanvas` the same
  work runs on the main thread.

**Alternatives considered.**
- *Always full-decode with libraw* — rejected: slow, memory-heavy, and hits the
  upstream worker bug far more often.
- *Trust the first embedded JPEG* — rejected: the first/smallest embedded JPEG is
  a tiny thumbnail; the algorithm scans **all** SOI markers and picks the widest
  that actually decodes ([§5.4](#54-raw-embedded-jpeg-extraction--validation)).
- *Server-side RAW conversion* — rejected: violates [ADR-1](#adr-1--local-first-no-backend-for-user-content).

**Trade-offs.** A RAW whose embedded preview is small *and* is over 80 MB gets
only the small preview (or a "preview unavailable" state). Acceptable: such files
are rare, and correctness/latency for the 99% case wins.

---

### ADR-7 — Lazy, cached metadata extraction

**Context.** A folder may hold thousands of files. EXIF/video metadata is needed
for the metadata panel and — critically — a *capture date* is needed to order
files chronologically. Reading every full file up front would be prohibitively
slow and memory-heavy.

**Decision.** Extract metadata in three tiers (RAW files get one more, on-demand `deep` pass for their true dimensions):
1. **Header-only reads.** [`metadata.service.ts`](../src/core/media/services/metadata.service.ts) reads
   only the first `MAX_HEADER_BYTES` (2 MB) of images before parsing with
   ExifReader; the video engine reads a video in slices.
2. **On-open capture-date pass, bounded-concurrency.** the session's project scan
   ([`project-scan.service.ts`](../src/core/session/services/project-scan.service.ts)) runs up to
   `METADATA_CONCURRENCY` = 8 concurrent workers to fill capture dates *only for files not already cached*,
   then sorts.
3. **Lazy per-view extraction.** Full metadata for the metadata panel is
   extracted on demand for the current photo **and the ones about to be shown**: three ahead
   in the direction of travel and one behind (`navWindow`, `AHEAD` = 3), skipping what the filter hides, then cached.

The result is cached in three places: an in-memory `Map` (`metadataByKey`, the state the UI reads), a
runtime variable (`rt.metadataCache`), and the persisted DB (`metadataCache`), so re-opening a
folder is effectively instant.

**Rationale.**
- Header-only reads cap per-file cost regardless of a RAW/TIFF being tens of MB.
- Prefetching neighbors makes arrow-key navigation feel instantaneous.
- Persisting the cache turns the expensive first open into a one-time cost.

**Alternatives considered.**
- *Extract everything eagerly on open* — rejected: unacceptable latency and
  memory for large folders.
- *No cache* — rejected: every reopen would re-pay the full extraction cost.

**Trade-offs.** The persisted metadata cache grows with the folder; bounded to
`MAX_METADATA_ENTRIES` (100 000) on load. Persistence is debounced (1500 ms) to
avoid write amplification while navigating.

---

### ADR-8 — Explicit blob-URL lifecycle management

**Context.** Each previewable file needs an `URL.createObjectURL(file)`; each
decoded RAW gets its own object/data URL. Object URLs pin their backing blob in
memory until explicitly revoked — a classic browser memory leak when navigating
large folders or re-opening directories.

**Decision.** Create photo URLs lazily and keep them bounded: `photoUrl()` in
[`photo-url.ts`](../src/shared/lib/photo-url.ts) mints a URL the
first time a photo is shown and holds at most 400 in an LRU keyed by the `File` (so a
re-read folder never gets a stale URL). The session never touches the DOM: it reports
`photoUrlsCleared` (project closed or reloaded), `photoUrlDropped` (fresh URL on the next
use, via `recreatePreviewUrl` when an `<img>` fails to decode) and `urlRevoked` (a RAW
preview or thumbnail no longer used) as events, and
[`useSessionFacade`](../src/app/binding/useSessionFacade.ts) revokes accordingly; `dispose()`
on unmount does the same. The RAW decoder also revokes any superseded embedded preview
when a full decode wins.

```ts
// photo-url.ts
export const revokeAllPhotoUrls = (): void => {
  for (const url of urls.values()) URL.revokeObjectURL(url)
  urls.clear()
}
```

**Rationale.**
- Prevents unbounded memory growth: a folder of thousands of photos never holds
  thousands of URLs, and nothing outlives a reload.
- A fresh URL forces the browser to re-fetch/re-decode, which handles the real-world
  case where a large image fails its first decode.
- Non-previewable formats (RAW, HEIC, TIFF, JPEG 2000) get no URL (`photoUrl()` returns `null`), so no
  URL is minted for something that can't render in `<img>`.

**Alternatives considered.**
- *Mint a URL for every file on open* — the original approach; replaced by the lazy
  LRU because it scales with the folder size.
- *Rely on GC* — rejected: object URLs are not garbage-collected while the
  document lives; they must be revoked.
- *Data URLs everywhere* — rejected: huge base64 strings for full-size photos;
  object URLs are cheaper for the source files (data URLs are used only for the
  *bounded, re-encoded* RAW previews).

**Trade-offs.** The revoke bookkeeping (the LRU, the session events, the RAW preview
maps) adds code; the payoff is a flat memory profile.

---

### ADR-9 — The libraw worker patch — SUPERSEDED by [ADR-13](#adr-13--platform-decoders-in-workers-and-libraw-without-new-function)

> **SUPERSEDED.** Kept for history. `patchLibRawWorker()` is gone: libraw-wasm 1.6.0 settles its own replies, and `raw-decoder.ts` disposes the instance when its worker fails. The 20 s timeout and the all-white check stay.

**Context.** `libraw-wasm` (through at least 1.4.0; the project now depends on `^1.6.0`, which
reworked its worker handling, while the patch is still applied) ships a broken worker message
handler: on a worker error it reads the promise rejecter from `.throw`, but the
value is stored under `.error`. The mismatch throws *"n is not a function"* inside
`onmessage` and leaves the decode promise **pending forever** — the RAW spinner
hangs indefinitely.

**Decision.** Monkey-patch each `LibRaw` instance's worker at construction time in
[`raw-decoder.ts`](../src/app/platform/raw-decoder.ts) via `patchLibRawWorker()`,
re-binding `onmessage`/`onerror` to settle the pending promise correctly, and
layer three more guards on top: a 20 s `withTimeout`, an all-white-output
sanity check, and `worker.terminate()` in a `finally` so decoding many RAWs
doesn't accumulate workers.

```ts
worker.onmessage = ({ data }) => {
  const pending = r.waitForWorker; if (!pending) return;
  r.waitForWorker = false;
  if (data?.error) pending.error(data.error); else pending.return(data?.out);
};
worker.onerror = (e) => { const p = r.waitForWorker; if (!p) return;
  r.waitForWorker = false; p.error(e?.message || "libraw worker error"); };
```

**Rationale.**
- A hung promise is the worst failure mode (no error, no timeout, permanent
  spinner). The patch converts it into a normal rejection the caller can catch.
- Defense-in-depth: even if the patch missed a code path, `withTimeout` still
  bounds the wait, and the `finally` still reaps the worker.

**Alternatives considered.**
- *Fork/vendor libraw-wasm* — rejected: heavier maintenance than a targeted
  runtime patch; the patch is small, documented, and self-contained.
- *Only rely on the timeout* — rejected: a 20 s hang per RAW is a terrible UX;
  the patch settles most errors immediately.

**Trade-offs.** The patch reaches into private worker internals (`r.worker`,
`r.waitForWorker`) and could break on a future libraw-wasm refactor — but it is
isolated to one function, and the timeout keeps the app safe if it ever stops
working. Together with [ADR-6](#adr-6--embedded-jpeg-first-raw-strategy-libraw-as-fallback),
libraw is invoked rarely, minimizing exposure.

---

### ADR-10 — Default Copy mode for safety

**Context.** A sort assigns the current file into a target folder. This can either
**copy** (duplicate) or **cut** (move). Move is destructive: a wrong keypress
relocates the original.

**Decision.** Default to **Copy** (the session's initial state has `moveMode: "copy"`, and the fresh DB
seeds `moveMode: "copy"`). Cut is opt-in and persisted per project. Even in Cut
mode, every operation is reversible via the undo stack.

**Rationale.**
- Non-destructive by default follows the principle of least surprise; a
  misfired shortcut costs a duplicate, not lost originals.
- `sanitizeState` coerces any unexpected persisted `moveMode` back to `copy`
  (`s.moveMode === "cut" ? "cut" : "copy"`), so a corrupt DB can't silently put
  the user in destructive mode.

**Alternatives considered.**
- *Default to Cut* — rejected: destructive default; higher blast radius on error.
- *Confirmation dialogs* — rejected: kills the fast keyboard flow; undo is the
  better safety net for a rapid workflow.

**Trade-offs.** Copy leaves the originals in place, so a fully copy-sorted folder
has duplicates until the user removes the originals — an intentional, reversible
outcome.

---

### ADR-11 — Single-container Node/helmet static server (nginx removed) — SUPERSEDED by [ADR-12](#adr-12--single-container-nginx-configured-in-the-dockerfile-bun-build-stage-only)

> **SUPERSEDED.** Kept for history. `server/` has been deleted and nginx is back, configured inside the `Dockerfile`.

**Context.** The app is static assets, but they must be served with a strict CSP,
cross-origin isolation (COOP/COEP/CORP — required for the WASM/worker pipeline),
correct WASM/`.webmanifest` MIME types, immutable hashed assets, no-cache HTML,
and an SPA fallback. Earlier revisions used nginx as a reverse proxy in front of
the app.

**Decision.** Ship a **single container** via `docker compose` — **no nginx, no
reverse proxy**. A tiny hardened Node server, `server/index.js` (deleted)
(Express 5 + helmet 8 + compression), does all of it. The multi-stage
[`Dockerfile`](../Dockerfile) builds the bundle (node:22-slim, pnpm 9), installs
only `express`/`helmet`/`compression` for the runtime, and runs as the non-root
`node` user with `EXPOSE 8080` and a `/healthz` healthcheck.

**Rationale.**
- One process is easier to reason about, audit, and pin than an nginx + app
  split; the security headers and cross-origin isolation live in one place, in
  the same language as the app.
- `helmet` + a small Permissions-Policy middleware produce the exact header set
  the CSP/COOP/COEP posture requires (see [SECURITY.md](SECURITY.md)).
- The runtime image copies only audited `node_modules` and `dist` (as
  `./public`), keeping the attack surface minimal.

**Alternatives considered.**
- *Keep nginx* — rejected: a second server to configure and harden, duplicating
  MIME/CSP logic and adding a moving part for no functional gain at this scale.
- *A static CDN/host* — viable for pure hosting, but wouldn't guarantee the exact
  COOP/COEP + WASM MIME behavior the app needs; the Node server is portable and
  self-describing. For public HTTPS, TLS is terminated at the platform edge
  (Cloudflare / LB / Caddy / Traefik) with `TRUST_PROXY=1`.

**Trade-offs.** A Node runtime is a larger base than a static nginx image, but the
container is hardened at the compose layer (read-only rootfs + tmpfs, `cap_drop:
ALL`, `no-new-privileges`, `init: true`, CPU/memory limits, log rotation). Details
in [SECURITY.md](SECURITY.md).

### ADR-12 — Single-container nginx configured in the Dockerfile (bun build stage only)

**Context.** ADR-11 replaced nginx with a small Express + helmet server. That added
a second dependency tree (`server/package.json`, its own lockfile) and a `server-deps`
image stage, and Node appeared in three `FROM` lines (`node:22-slim`, twice
`node:22-alpine`) for what is, at runtime, a static file host.

**Decision.** Keep the single container, but serve it with the unprivileged
`nginxinc/nginx-unprivileged:alpine` image. The whole nginx config (security
headers, `$cache_control` map, SPA fallback, 405 for non-GET/HEAD, `/healthz`) is a
heredoc in the [`Dockerfile`](../Dockerfile), so the repo's only deploy files are
`Dockerfile` and `docker-compose.yml`. The only other stage is the build stage on
`oven/bun:1.5.0-alpine` (no Node image; `bun run --bun build`). `server/` is deleted. One extra `location = /mcp` serves the MCP server package that
`bun run build` packs into `dist/mcp`.

**Rationale.**
- No runtime dependencies to audit: the final image holds nginx and `dist` only.
- One file to read for the build and the serving behavior; no separate lockfile.
- The exact header set from [SECURITY.md](SECURITY.md) is unchanged, now emitted by
  `add_header ... always` at server level.

**Alternatives considered.**
- *Keep Express + helmet (ADR-11)* — rejected: extra package, lockfile, and stage for
  behavior nginx provides natively.
- *Mount an `nginx.conf` from the repo* — rejected: the requirement is a repo with
  only `Dockerfile` and `docker-compose.yml`.

**Trade-offs.** nginx drops inherited `add_header` as soon as a `location` declares
its own, so headers are declared once at server level and per-path `Cache-Control`
comes from a map (without `always`, so 404s are never `immutable`). Stock nginx has
no brotli (gzip only). HSTS is sent on every response; browsers only honour it over
HTTPS. `TRUST_PROXY`, `PORT`, `HOST` and `STATIC_DIR` no longer exist.

---

### ADR-13 — Platform decoders in workers, and libraw without `new Function`

> **SUPERSEDED in part** by [ADR-14](#adr-14--natas-own-decoding-engines). Still true: decoders sit behind `DecoderPort`, run in workers and load only when needed, and the CSP is unchanged. No longer true: libheif-js, OpenJPEG, `libraw-wasm` and `scripts/libraw-no-eval.ts` are gone, and videos are no longer limited to what the browser plays.

**Context.** Chromium shows no HEIC, TIFF or JPEG 2000 in `<img>`. And libraw-wasm's worker runs JavaScript
built from text (`new Function`), which the CSP forbids, so libraw failed in the production build.

**Decision.** libheif-js, geotiff and OpenJPEG run behind the existing `DecoderPort` in at most two workers, each
loaded only when a file needs it; a video's thumbnail is a frame the browser draws itself. The Vite plugin
[`scripts/libraw-no-eval.ts`](../scripts/libraw-no-eval.ts) replaces the `new Function` calls with closures and
stops the build if libraw-wasm changes shape.

**Alternatives considered.** Allowing `'unsafe-eval'` in the CSP: rejected, it weakens the policy for the whole app.

**Trade-offs.** A larger precache (about 5.1 MB) and a rewrite tied to the libraw-wasm version.

---

### ADR-14 — NATA's own decoding engines

> **SUPERSEDED in part** by [ADR-15](#adr-15--no-decoder-for-paid-codecs-the-device-decodes): libheif and libde265 are
> gone, the FFmpeg build has free codecs only and no threaded variant, and what needs a patent license is decoded by the
> device. The rest of this decision holds.

**Context.** The decoders came as npm packages built by others. The libraw package needed a build-time rewrite to run
under the CSP, the video metadata package's WASM was not even shipped, HEIC decoding was slow, GoPro RAW and DNG
with JPEG XL data had no preview, and many videos could only be sorted blind.

**Decision.** NATA compiles the open-source libraries itself, in Docker, from pinned versions
([`scripts/engines/`](../scripts/engines)), and commits the output to `src/app/platform/engines/`: LibRaw 0.22.1,
libheif 1.23.7 with libde265 1.1.3 (SIMD, a C API of our own, large grids decoded in helper workers),
hayro-jpeg2000, jxl-rs (used only when the browser cannot show JPEG XL), GoPro's VC-5 decoder, and FFmpeg 9.1
(LGPL parts only) for videos. All are built without `eval`. TIFF stays on geotiff, a plain JavaScript package.
Videos go to the browser first; its own player takes over only where the browser cannot (WebCodecs first, then
FFmpeg). Nothing is converted.

**Alternatives considered.**
- *Keep the npm packages and patch them* — rejected: versions, build flags and fixes stay in other hands.
- *Allow `'unsafe-eval'`* — rejected, it weakens the policy for the whole app.
- *Convert unplayable videos (for example with ffmpeg.wasm) and play the result* — rejected: slow, memory-hungry
  and it needs the whole file converted before the first picture.
- *A server that transcodes* — rejected by [ADR-1](#adr-1--local-first-no-backend-for-user-content).

**Consequences.**
- We update the libraries: a security release upstream means a new pin, a rebuild and a commit. `bun audit` does
  not cover them.
- LibRaw, FFmpeg, libheif and libde265 are LGPL: they stay separate, replaceable files with their recipes, and
  `NOTICE` and `THIRD-PARTY-LICENSES.md` carry their licenses.
- The repository holds the WASM files, and the precache grows to about 8.6 MB (precache limit 10 MB per file). The
  engines download in the background after the first load and then work offline.
- Software decoding of large videos can be slower than real time; the player then drops pictures.
  than real time; the player then drops pictures.

---

### ADR-15 — No decoder for paid codecs, the device decodes

**Context.** An app that ships a decoder distributes it. H.264, HEVC, AAC and others are under patent licenses, and for
some codecs the status is unclear. The user's browser and device usually have these decoders already.

**Decision.** NATA ships no decoder for H.264, HEVC, AAC, VC-1/WMV9, DNxHD/HR, DTS, TrueHD, WMA Pro/Voice/Lossless,
QCELP, CineForm, VP8, VP9, AV1 or Opus. The device decodes them (the `<video>` element, then WebCodecs). The FFmpeg
engine opens every container, reads the facts and decodes the free formats; it is one build without threads (3.3 MB).
HEIC is shown by the browser, or NATA reads the file and the device's HEVC decoder decodes it.
`scripts/engines/codecs.test.ts`, part of `bun run check`, fails when a listed decoder gets into the build.

**Alternatives considered.**
- *Ship all decoders* — rejected: NATA would distribute decoders that need patent licenses.
- *Write our own decoders* — rejected: it removes the LGPL but not the patents, which cover the method and not the code.

**Consequences.**
- What plays depends on the device. The viewer says "This device does not support this format" and names the codec;
  with only the sound unsupported, the picture plays with a note. Such files can still be sorted and show their details.
- A smaller download: the precache is about 8.6 MB.
- The video engine needs no cross-origin isolation.

---

## 4. Design patterns used

| Pattern | Where | Purpose |
|---------|-------|---------|
| **Controller (headless session)** | [`createSession()`](../src/core/session/services/session.service.ts) | One session owns state + orchestration; components stay presentational. See [ADR-2](#adr-2--a-headless-session-as-controller-instead-of-a-heavier-state-library). |
| **Engine doors / Facade** | `@/core/{project,media,session,ports}`; `app/binding/useSessionFacade.ts` | Encapsulate persistence, metadata and the session behind narrow, testable APIs; the facade flattens the session for the UI. |
| **Ports & adapters** | `core/ports` (`FolderPort`, `KeyValuePort`, `RecordStorePort`, `DecoderPort`); `app/platform/*`, `mcp/node-folder.ts` | The engine asks the platform through ports; the browser and Node each supply their own. |
| **Strategy** | `decodeRawImage` (embedded-first vs. full decode) | Pick the decode strategy by preview sharpness, file size and whether a full decode was asked for. |
| **Registry / Table-driven config** | `PHOTO_FORMATS` in [`file-formats.constants.ts`](../src/core/media/constants/file-formats.constants.ts) (lookups in [`file-formats.helpers.ts`](../src/core/media/helpers/file-formats.helpers.ts)) | Format support is data, not branching logic — extension→config lookup tables. |
| **Producer/consumer queue** | `writeChain` in `db-session.store.ts`; `rawDecodeQueue`/`metaQueue` in the session runtime | Serialize writes; dedupe in-flight decode/extract work. |
| **Command + Memento (undo)** | `UndoEntry` stack + `undoLastOperation` (session) | Each sort records enough to reverse itself; undo replays the inverse operation. |
| **Guard / Sanitizer** | `sanitizeState`, `safeRecord`, `validateFolderName` | Normalize untrusted input at the boundary; see [SECURITY.md](SECURITY.md). |
| **Adapter (fallback)** | `moveFileHandle` | Uses native `handle.move()` when present, else copy-then-delete. |
| **Debounce** | `persistMetadata` in the session's metadata service (lodash.debounce, 1500 ms) | Coalesce metadata-cache writes during navigation. |
| **Bounded concurrency (worker pool)** | capture-date pass in the session's project scan; RAW preview and image decode workers ([`worker-pool.ts`](../src/app/platform/worker-pool.ts)) | Up to 8 cooperating async workers sharing a cursor; pools of Web Workers for decoding. |
| **Observer store** | [`status.store.ts`](../src/shared/stores/status.store.ts) (Zustand); the session's own `subscribe` | Transient toasts triggerable from outside React; session state change notifications. |
| **Error Boundary** | `GlobalErrorBoundary` ([`src/app/errors`](../src/app/errors)), mounted in [`AppProviders.tsx`](../src/app/providers/AppProviders.tsx) | Contain render-time crashes below the theme provider. |

---

## 5. Core algorithms

### 5.1 Chronological sort with mtime fallback

**Goal.** Order files by *when they were taken*, degrading gracefully when a
capture date is missing or unparseable.

**Steps.**
1. Scan the top level of the opened directory; keep entries whose extension is a
   supported image/video (`isSupportedImage`).
2. For each file **without cached metadata**, extract header-only metadata to get
   a capture date. This runs with **bounded concurrency** (up to 8 workers over a
   shared `cursor`), reporting progress every 8 files.
3. Compute a sort timestamp per file: parsed capture date if available, else the
   file's `lastModified` (filesystem mtime).
4. Sort ascending (oldest first); break ties by locale-compared file name for a
   stable order.

```ts
const sortTs = (p: PhotoFile) =>
  parseCaptureDate(cache[p.key]?.dateTaken) ?? p.file.lastModified;
imageFiles.sort((a, b) => sortTs(a) - sortTs(b) || a.key.localeCompare(b.key));
```

**Why it's robust.** A file with no EXIF (e.g. a screenshot, an SVG) still gets a
sensible position from its mtime, and the name tiebreak means the order is
deterministic across runs.

### 5.2 Collision-safe naming — `getUniqueFileName`

**Goal.** Never silently overwrite a file already present in the target folder.

**Steps.**
1. If the name is free in the target dir, use it as-is.
2. Otherwise split into base + extension and probe `base_1.ext`, `base_2.ext`, …
   until a free name is found.

```ts
const getUniqueFileName = async (dir, name) => {
  if (!(await fileExists(dir, name))) return name;
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext  = dot > 0 ? name.slice(dot)   : "";
  let i = 1, candidate = `${base}_${i}${ext}`;
  while (await fileExists(dir, candidate)) candidate = `${base}_${++i}${ext}`;
  return candidate;
};
```

`fileExists` is implemented by attempting `dir.getFileHandle(name)` and catching
the not-found rejection — there is no `exists()` primitive in the File System
Access API.

### 5.3 Copy/Cut assignment + undo reversal

**Assign (`assignPhotoToFolder`; a batch goes through the same path).**
1. Resolve the target directory handle (from the folder or the session's handle map).
2. `applyAssign` computes a collision-free `createdName` via `getUniqueFileName`.
3. **Copy mode:** `writeFileTo(target, createdName, file)`.
   **Cut mode:** `moveFileHandle(...)`, then **re-acquire** the handle at its new
   location (`target.getFileHandle(createdName)`) so `PhotoFile.handle` is never
   stale; the new place is kept in `movedPaths`.
4. Record a serializable `SortOperation`, update `sortedPhotos[photo.key] =
   folderId`, push an `UndoEntry` (cap `MAX_UNDO` = 20), advance `currentIndex`, and enqueue a
   DB write. A photo whose copy/move is already in flight is skipped.
5. On failure, log a `success: false` operation with the error message and still
   persist — the log reflects reality.

**Undo (`undoLastOperation`).** Pop the last `UndoEntry` and apply the inverse:
- **Cut:** re-acquire the moved file by `createdName` and move it **back** to the
  root under its original `photoName`; restore the handle and the old path.
- **Copy:** simply `removeEntry(createdName)` — delete the duplicate that was
  created.

Then delete the mapping, pop the stack, restore `currentIndex`, and persist.
Because the undo entry stores the *actual* `createdName` (which may differ from
the original name after a collision suffix), the reversal targets exactly the file
that was written.

```mermaid
flowchart TD
  A[Key 1-9 pressed] --> B{moveMode?}
  B -->|copy| C[writeFileTo target/createdName]
  B -->|cut| D[moveFileHandle -> re-acquire handle, mark moved]
  C --> E[record SortOperation + push UndoEntry]
  D --> E
  E --> F[update sortedPhotos + advance index]
  F --> G[enqueue DB write]
  H[Ctrl/Cmd+Z] --> I{entry.mode?}
  I -->|copy| J[removeEntry createdName]
  I -->|cut| K[move file back to root as photoName]
  J --> L[delete mapping, pop stack, restore index]
  K --> L
  L --> M[enqueue DB write]
```

### 5.4 RAW embedded-JPEG extraction & validation

**Goal.** Find the *largest decodable* embedded JPEG in a RAW file without
truncating it, and show it upright.

**Steps** ([`raw-embedded.ts`](../src/app/platform/raw-embedded.ts), run in a worker by
[`raw-preview.worker.ts`](../src/app/platform/raw-preview.worker.ts)).
1. Read the whole file into a `Uint8Array` and collect every SOI offset (a JPEG
   starts with `FF D8 FF`), jumping between `0xFF` bytes with `indexOf`.
2. Build candidate spans: each SOI to the **next** SOI (or EOF), capped at
   `MAX_CANDIDATE_BYTES` (40 MB) — an over-long span means the scan ran into raw
   sensor data, not a preview.
3. Read each candidate's frame size from its own header (walk the marker segments to the SOF within the first
   64 KB, no decoding). A candidate with no readable frame is sensor data that merely starts with `FF D8 FF`
   and is dropped. Sort widest first, longest first among equals.
4. Read the RAW's TIFF orientation tag (the embedded JPEG is usually stored unrotated); a JPEG with its own
   EXIF block is already rotated by the browser, so it counts as upright.
5. Take the first candidate that decodes: `createImageBitmap` with a resize (the browser downsizes while
   decoding, so the full-size bitmap is never built), draw it upright on an `OffscreenCanvas` and encode a
   bounded JPEG (≤ `MAX_PREVIEW_DIM` 2048 px, quality 0.85). The decoder finds the real EOI itself and
   ignores trailing bytes — this sidesteps the truncation failure mode of a hand-rolled EOI scan on formats
   like Sony ARW.

```ts
for (let i = data.indexOf(0xff); i !== -1 && i + 2 < data.length; i = data.indexOf(0xff, i + 1))
  if (data[i + 1] === 0xd8 && data[i + 2] === 0xff) sois.push(i);
// ... spans = SOI[i] .. min(SOI[i+1] ?? EOF, SOI[i] + MAX_CANDIDATE_BYTES)
// ... sizedCandidates(): header-declared width, widest first; first one that decodes wins
```

Without workers or `OffscreenCanvas` the same steps run on the main thread (`extractEmbeddedPreviewSlow`,
encoding on a regular canvas); with no candidate that has a readable header it decodes the largest spans and keeps the
widest; if `createImageBitmap` is unavailable the largest candidate is trusted without validation (a graceful
degradation path).

### 5.5 All-white decode detection

**Goal.** Detect a failed full libraw decode that emits an all-white buffer, so
the app can fall back instead of showing a blank white frame.

**Steps.** Sample ~2000 evenly-spaced bytes across the decoded buffer; if > 95%
are `255`, treat the decode as failed and return `null`.

```ts
const checkIfAllWhite = (data) => {
  const step = Math.max(1, Math.floor(data.length / 2000));
  let white = 0, checked = 0;
  for (let i = 0; i < data.length; i += step) { if (data[i] === 255) white++; checked++; }
  return checked > 0 && white / checked > 0.95;
};
```

Sampling (rather than scanning every byte) keeps the check O(2000) regardless of
image size.

### 5.6 Flexible date parsing

**Goal.** Turn the many date shapes EXIF and video containers emit into a single
comparable timestamp for chronological sort.

**Handled forms.** EXIF `"2023:01:02 13:04:05"`, `"2023-01-02 13:04:05"`,
`"UTC 2023-01-02 13:04:05"`, ISO 8601 with `T`, and date-only.

**Steps.**
1. Trim; strip a leading timezone token like `"UTC "` (`/^[A-Z]{2,4}\s+/`).
2. If the string contains `T`, let `new Date()` parse it directly.
3. Otherwise split date/time; convert the EXIF colon-date (`2023:01:02`) to dashes
   (`2023-01-02`); default a missing time to `00:00:00`; construct
   `new Date("YYYY-MM-DDThh:mm:ss")`.
4. Last resort: hand the original string to `new Date()`; return `null` if still
   unparseable.

`parseCaptureDate` wraps this and returns milliseconds (or `null`), which the sort
comparator falls back from to `file.lastModified` — see [§5.1](#51-chronological-sort-with-mtime-fallback).

---

## 6. Concurrency & race-condition handling

NATA has three concurrency hotspots, each handled explicitly:

1. **Rapid mutations → the DB write chain.** Holding a shortcut key fires
   assignments faster than a JSON write completes. All writes are serialized
   through `enqueue`/`writeChain` ([ADR-5](#adr-5--single-writer-db-promise-chain)),
   so every read-modify-write sees the previous write's result. The chain is
   error-tolerant: a failed task neither wedges the queue nor throws an unhandled
   rejection.

2. **Duplicate/overlapping async work → dedupe sets.** The lazy metadata watcher
   and the RAW decode watcher can both re-fire for the same file (state changes,
   neighbor prefetch). Each guards with a set held in the session runtime (`rt`):
   - `metaQueue` — a key currently being extracted is skipped.
   - `rawDecodeQueue` + `rawPreviewKeys` + `failedRawDecodes` — a key
     already decoded, in-flight, or previously *failed* is not retried. A failed
     RAW is recorded so the spinner doesn't loop forever on an undecodable file.
   - A `cancelled` flag in the metadata watcher's cleanup drops results that arrive
     after the watcher re-runs (stale-closure guard).

3. **Bounded parallelism on open.** The capture-date pass runs up to 8 async
   workers over a shared `cursor` — enough parallelism to hide I/O latency without
   opening thousands of file reads at once.

**Handle freshness.** After a `cut`, the source handle is invalid, so
`assignPhotoToFolder` re-acquires the handle at the destination and `undo`
re-acquires it back at the root. Handles are always re-derived by name, never
cached across a move (ties back to [ADR-4](#adr-4--fully-serializable-operation-log-with-no-handles)).

---

## 7. Error handling & resilience

The design assumes **every** external operation can fail, and none should crash
the app or block the user:

- **DB load is total, never throwing.** `loadProjectState` returns `null` for a
  missing, corrupt-JSON, wrong-shape, or older-version file, and the app starts
  fresh; an unusable file is first copied aside (`.nata-sort-db.unreadable-<time>.json`)
  with a visible notice. A file from a *newer* major version, or one that could not be
  copied aside, is never replaced: the session works in memory and saves nothing to it.
  On success it runs `sanitizeState` ([SECURITY.md](SECURITY.md)) so nothing downstream
  must re-validate.
- **Metadata extraction fails soft.** `extractMetadata` returns a default
  metadata object on any error; ordering then falls back to mtime.
- **A video that cannot be read fails soft.** It keeps the default metadata and a plain tile, and the player says it
  cannot be played.
- **RAW decode is guarded.** 20 s timeout + worker disposal + all-white
  check + `failedRawDecodes`; on total failure the viewer shows a
  "preview unavailable" state rather than a hang or crash.
- **File operations report and persist failure.** A failed copy/move logs a
  `success: false` `SortOperation` (with the error message) and still writes the
  DB, so the operation log is an honest record.
- **Missing folders on restore are skipped.** If a persisted folder no longer
  exists on disk, it's skipped with a warning and its mappings are dropped
  (`validFolderIds` filter), keeping state consistent with the filesystem.
- **Preview decode retry.** An `<img>` that fails its first decode triggers
  `recreatePreviewUrl` to mint a fresh object URL and retry.
- **Render crashes are contained.** The `GlobalErrorBoundary` (mounted in `AppProviders.tsx`)
  catches render-time exceptions of everything below it, and each route has its own
  error boundary.
- **Browser capability check.** Missing `showDirectoryPicker` yields a clear
  localized error ("Your browser does not support the File System Access API"; the start screen already says
  it works in Chrome, Edge and Opera), instead of a cryptic `undefined` failure.
- **Outside changes are surfaced, never overwritten.** When the project database changes on disk while NATA
  holds unsaved changes, a warning banner over the work area offers *Reload* or *Keep mine* (it has no close
  button; nothing is saved until one is chosen). A damaged shared catalog shows a danger banner (*Restore from
  backup* or *Start a new catalog*) and stays read-only; the damaged file is copied aside, never deleted.
- **User-cancelled picker is not an error.** `AbortError` from the directory
  picker is swallowed silently.

---

## 8. Extensibility: adding a new format

Format support is **table-driven** — the registry
[`core/media/constants/`](../src/core/media/constants) is the single place to extend (the helpers in
[`file-formats.helpers.ts`](../src/core/media/helpers/file-formats.helpers.ts) read from it).

**To add a format:**
1. Add an entry to `PHOTO_FORMATS` with its `extensions`, optional `mimeTypes`,
   `label`, `category` (`standard | raw | vector | video | other`), and
   `previewable` flag.

   ```ts
   qoi: {
     extensions: [".qoi"],
     mimeTypes: ["image/qoi"],
     label: "QOI",
     category: "standard",
     previewable: false, // true only if the target browser can render it in <img>
   },
   ```

2. That's it for detection: the derived tables (`ALL_EXTENSIONS`,
   `PREVIEWABLE_EXTENSIONS`, `EXTENSION_TO_FORMAT`) and the helpers
   (`isSupportedImage`, `isPreviewable`, `getFileFormatInfo`) pick it up
   automatically, so scanning, ordering, and the viewer route it correctly.

**Behavior by category, no extra wiring needed:**
- `standard` / `vector` / `other` (previewable) → rendered via `<img src=blob:>`.
- `video` → rendered via `<video>` or NATA's player; facts and thumbnail from the video engine when needed ([ADR-15](#adr-15--no-decoder-for-paid-codecs-the-device-decodes)).
- `raw` → routed to the RAW decode pipeline ([ADR-6](#adr-6--embedded-jpeg-first-raw-strategy-libraw-as-fallback)); set `previewable: false`.
- Formats `<img>` cannot show but NATA can decode (HEIC, TIFF, JPEG 2000) → set `previewable: false` and a
  `decoder` ([ADR-14](#adr-14--natas-own-decoding-engines)).

**When extra code is warranted:** a genuinely new *decode path* (another `decoder` value or a new RAW
engine) is a new decoder module in the adapter, chosen in `app/platform/decoder.ts` behind the existing
`DecoderPort` — but the *registry entry above is still the entry point*.
Set `previewable` honestly to match what the browser can actually render.

**Security note.** SVGs are deliberately rendered via `<img src=blob:>` so any
embedded scripts never execute; keep that invariant for any new
markup-bearing format. See [SECURITY.md](SECURITY.md).

---

## 9. Trade-offs & known limitations

| Area | Limitation | Rationale / mitigation |
|------|-----------|------------------------|
| **Browser support** | Chromium-only (needs the File System Access API). | Core premise; the app detects and explains the requirement rather than degrading silently. |
| **Scope** | Top-level, non-recursive scan; no nested traversal. | Keeps the model simple and the destination folders unambiguous; matches the target workflow. |
| **HEIC, TIFF, JPEG 2000, JPEG XL** | No preview over 1 GB, over 200 megapixels or after 30 s, for a damaged file, or for rare TIFF layouts ([ARCHITECTURE §12.2](ARCHITECTURE.md#122-heic-tiff-jpeg-2000-and-jpeg-xl)). CMYK colours are approximate without a profile. | Bounds memory and time; a placeholder is better than wrong colours. |
| **RAW previews** | A RAW with only a *small* embedded preview **and** size > 80 MB gets just the small preview (or none). GoPro `.gpr` is read only with an RGGB or GBRG filter. | Full decode is skipped above `MAX_FULL_DECODE_BYTES` to protect memory. |
| **Own engines** | The WASM libraries are ours to update and rebuild ([ADR-14](#adr-14--natas-own-decoding-engines)). | Pinned versions and reproducible recipes in `scripts/engines/`. |
| **Video playback** | A codec that needs a patent license plays only where the device decodes it; a large video decoded in software may drop pictures. | It can still be sorted, and the codec is named; NATA does not convert video ([ADR-15](#adr-15--no-decoder-for-paid-codecs-the-device-decodes)). |
| **DB durability** | The DB lives *inside* the sorted folder; deleting/moving the folder loses session state. | Intentional: the DB is a decision cache, not the source of truth — the sorted files themselves persist. |
| **Undo depth** | In-memory undo stack capped at 20; cleared on reload. | Undo is a fast-workflow safety net, not full history; the persisted operation log (max 50) is the durable audit trail. |
| **Concurrency vs. throughput** | DB writes are strictly serialized ([ADR-5](#adr-5--single-writer-db-promise-chain)). | Correctness over throughput; writes are small and drain faster than a human sorts. |
| **Name-keyed mappings** | Renaming a file outside the app orphans its mapping. | Self-heals on the next scan; content-hash keys were rejected as too costly ([ADR-3](#adr-3--sort-mappings-keyed-by-file-name-not-array-index)). |
| **Copy-mode duplicates** | Fully copy-sorting a folder leaves the originals behind. | Non-destructive by default ([ADR-10](#adr-10--default-copy-mode-for-safety)); reversible and expected. |
| **Persisted-cache growth** | The metadata cache grows with folder size. | Bounded to 100 000 entries on load; debounced writes avoid amplification. |

---

*See also:* [ARCHITECTURE.md](ARCHITECTURE.md) for the source map,
[TDD.md](TDD.md) for how these designs are tested, and [SECURITY.md](SECURITY.md)
for the threat model, header set, and audit results referenced throughout.
