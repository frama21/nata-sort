# Engineering & Product Principles

The values that guide how NATA is built and how we decide trade-offs, expressed as concrete, testable commitments rather than slogans.

Version 2.12.0 · Last updated 2026-12-24 · Status: Living document

---

## Code-craft principles (Clean Code · YAGNI · DRY · KISS · Semantic · A11y)

Beyond the product principles below, **all code in this repository is written and reviewed against six craft principles**. They are non-negotiable review criteria, and the codebase has been audited against them.

### Clean Code

Small, single-responsibility functions with intention-revealing names; no dead code; comments explain _why_, not _what_. Formatting is enforced by `bun fmt` (`bun run format`, options in [bunfig.toml](../bunfig.toml)) and linting by oxlint (`bun run lint`). Example: the file-operation helpers in [file-ops.service.ts](../src/core/files/services/file-ops.service.ts) (`fileExists`, `getUniqueFileName`, `writeFileTo`, `moveFileHandle`) are pure and named for exactly what they do.

### YAGNI — You Aren't Gonna Need It

We build only what the product needs today. There is no backend, no state library beyond small Zustand stores, one thin router (React Router, two routes onto the same screen), one tiny framework-free store inside the engine, and no speculative abstraction layers. Metadata and RAW previews are computed lazily, on demand — never "just in case".

### DRY — Don't Repeat Yourself

Shared logic lives in one place: `megapixelsFrom()` in [metadata.helpers.ts](../src/core/media/helpers/metadata.helpers.ts) serves both the image and video paths of [metadata.service.ts](../src/core/media/services/metadata.service.ts); the database writers funnel through a single `mutateDatabase()` read-modify-write helper in [project-db.store.ts](../src/core/db/stores/project-db.store.ts); the security-header set is defined once per deployment target and mirrored, not re-derived.

### KISS — Keep It Simple

The simplest thing that works: a single JSON file for persistence, a promise chain (not a lock library) for write serialization, plain `<img>`/`<video>` tags for previews, and a stock nginx whose whole config lives in the Dockerfile instead of a custom server.

### Semantic

Meaningful names and semantic HTML: landmark elements (`<header>`, `<main>`), real `<button>`s, `<code>` for the database filename, and a `role="status"` live region for toasts. Types model the domain (`PhotoFile`, `SortFolder`, `SortOperation`) instead of leaking primitives.

### A11y — Accessibility

Full keyboard operation with a typing-guard, `aria-label`s on icon-only controls, `sr-only` labels, a visible focus ring, a `role="status"`/`aria-live` region for status changes, and a viewport that **permits user zoom** (WCAG 1.4.4 / 1.4.10). See [UI-Design.md](UI-Design.md) for the full treatment.

> **Audit result (2026-07-14).** The codebase was reviewed against these six principles and brought into compliance — extracting `mutateDatabase()` and `megapixelsFrom()` (DRY), restoring pinch-zoom and adding the live-status region (A11y), and applying Prettier repo-wide (Clean Code). `build`, `lint`, and `format:check` all passed (at the time run with pnpm; the repo has since moved to bun, oxlint and `bun fmt`, and Prettier is gone).

---

## How to read this document

NATA is a 100% client-side photo & video sorter: you open a local folder, preview each file in chronological order, and assign it to a sort sub-folder with single-key shortcuts. Nothing is uploaded — every byte is processed in your browser via the [File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API).

That single fact — *the user's files never leave their machine* — is the root from which most of these principles grow. Each principle below has three parts:

- **Statement** — a one-line commitment.
- **Why** — the reasoning and the risk we are managing.
- **How it shows up in this codebase** — concrete files, functions, and behaviors you can point at and verify.

These principles are ordered roughly by how load-bearing they are, not alphabetically. When two principles conflict on a specific decision, the [Decision-making guide](#decision-making-guide) at the end explains how we break the tie.

Related reading: [ARCHITECTURE.md](ARCHITECTURE.md), [SECURITY.md](SECURITY.md), [DEPLOYMENT.md](DEPLOYMENT.md).

---

## Principle 1 — Privacy & local-first: the user's data never leaves the device

**Statement.** All processing is local. There is no upload, no telemetry, no analytics, and no network egress of user content — ever.

**Why.** Photos and videos are among the most personal data people own. The moment an app *could* exfiltrate them, users must trust a privacy policy, a server operator, and a supply chain they cannot inspect. We remove that requirement entirely: if the bytes physically cannot leave the browser tab, there is nothing to leak, subpoena, breach, or monetize. Local-first is not a feature we bolt on; it is the product's reason to exist and its strongest security control. Everything else in this document is, in some sense, defending this promise.

**How it shows up in this codebase.**

- File access goes exclusively through the File System Access API. Choosing a folder is a direct `window.showDirectoryPicker()` call in [`src/app/platform/folder-picker.ts`](../src/app/platform/folder-picker.ts) (`pickDirectory`); the engine only ever receives a `FolderPort` and reads `FileSystemFileHandle`s the user explicitly granted (`openProject` in [`src/core/session/services/project-open.service.ts`](../src/core/session/services/project-open.service.ts)). A folder dropped on the start screen (`droppedFolder`) or reopened from the recent list asks for the same permission.
- There is **no fetch/XHR/WebSocket to any user-content endpoint** anywhere in the app. The Content-Security-Policy in the nginx config of the [`Dockerfile`](../Dockerfile) pins `connect-src` to `'self' blob: data:` and, for the opt-in AI-agent (MCP) bridge, the app's own loopback WebSocket (`ws://127.0.0.1:41174`, `ws://localhost:41174`, nothing remote; off until the user turns it on in Settings > MCP) — the browser itself forbids sending photo bytes to a third party.
- Persistence is a local JSON file, `.nata-sort-db.json`, written *inside the folder the user opened* by [`src/core/db/stores/project-db.store.ts`](../src/core/db/stores/project-db.store.ts) (`writeDatabaseFile`). State lives next to the data it describes, on the user's disk — not in any cloud.
- RAW, HEIC, TIFF and JPEG 2000 decoding (NATA's own engines, and `geotiff`), EXIF parsing (`ExifReader`), and video playback and metadata (the FFmpeg engine and the device's decoders) all run in-browser (WebAssembly / Web Workers). No image is ever sent to a decode service.
- No analytics SDK, no error-reporting beacon, no "phone home." Diagnostics are `console.warn`/`console.error` only (e.g. the RAW-decode and metadata-extract failure paths in `raw-preview.service.ts` and `metadata.service.ts` of `core/session`), which stay in the user's own devtools.
- The manifest and README state the promise plainly, and the app is an installable, offline-capable PWA precisely so it can keep working with the network fully disconnected.

---

## Principle 2 — Zero-trust of all input: every byte from outside the code is hostile until proven safe

**Statement.** Treat images, videos, folder names, and the on-disk database as untrusted input. Validate shape and bounds, sanitize, and never let external data drive control flow or memory unchecked.

**Why.** "Local-first" does not mean "trusted-first." The files a user opens may be malformed, adversarially crafted, or downloaded from anywhere. The `.nata-sort-db.json` file can be edited by any process with write access to that folder. Folder names are free-form user text that becomes a real filesystem path. A crafted image can carry a decompression bomb; a crafted JSON can attempt prototype pollution. Because we parse *untrusted binary and JSON at rest*, input handling is the largest part of our real attack surface, and we treat all of it as hostile by default.

**How it shows up in this codebase.**

- **The database is treated as untrusted input**: the file lives inside the user's chosen folder, so it may be corrupt, or crafted by whoever can write to that folder. `loadProjectState` in [`src/core/db/services/db-file.service.ts`](../src/core/db/services/db-file.service.ts) runs a three-gate pipeline:
  1. `JSON.parse` inside try/catch → corrupt JSON is rejected with a visible warning, never throws.
  2. `isValidState()` structural validation → wrong shape is rejected.
  3. `parsed.version !== DB_VERSION` (`"2.0"`) → incompatible schema is reset (a file from a newer major version is left untouched instead).

  An unusable file is first copied aside (`keepUnreadableDatabase`).
- **Prototype-pollution defense.** `safeRecord()` ([`db-state.helpers.ts`](../src/core/db/helpers/db-state.helpers.ts)) copies records into a **null-prototype object** (`Object.create(null)`) and drops `__proto__`, `constructor`, and `prototype` keys (`DANGEROUS_KEYS`). Nothing an attacker writes into `sortedPhotos` or `metadataCache` can climb the prototype chain.
- **Unbounded-memory defense.** `sanitizeState()` bounds every collection: `MAX_SORTED_ENTRIES` / `MAX_METADATA_ENTRIES` = 100,000, `MAX_FOLDERS` = 1,000, collection snapshots to `MAX_COLLECTION_FILES` = 100,000 ids, operations sliced to `MAX_OPERATIONS` = 50, and scalar fields (`moveMode`, `currentIndex`) coerced to safe defaults. A malicious DB cannot exhaust memory or inject a bogus mode.
- **Folder-name validation** in [`src/core/folders/helpers/folder-name.helpers.ts`](../src/core/folders/helpers/folder-name.helpers.ts) (`validateFolderName`) rejects path separators and Windows-reserved punctuation (`\ / : * ? " < > |`), ASCII control characters, `"."`/`".."`, reserved device names (`CON`, `PRN`, `AUX`, `NUL`, `COM1-9`, `LPT1-9`), trailing dot/space, and names over 200 characters — *before* the name reaches `getDirectoryHandle({ create: true })`. It is defense-in-depth on top of the File System Access API's own segment rejection.
- **Crafted-image DoS is patched.** `ExifReader` was bumped `^4.38.1 → ^4.41.0` (now `^4.56.0`) to close GHSA-h64w-w9pr-82m4 (HIGH — crafted ICC `mluc` tag) and GHSA-rr89-w3h9-m66j (MODERATE — unbounded metadata decompression). Since `ExifReader` parses *untrusted user images*, this was the most material dependency finding. See [SECURITY.md](SECURITY.md).
- **Bounded image parsing.** Image metadata reads only the first 2 MB header slice (`MAX_HEADER_BYTES`) in [`src/core/media/services/metadata.service.ts`](../src/core/media/services/metadata.service.ts), and RAW decoding is size-capped (see Principle 6). We never hand an unbounded blob to a decoder.
- **SVGs never execute.** SVGs are rendered via `<img src="blob:…">`, so any embedded `<script>` is inert — the browser treats the image as an image, not a document.
- Restored state is re-checked against live reality: on load, `openProject` in `project-open.service.ts` drops sort mappings whose target folder no longer exists (`validFolderIds`) and skips DB-listed folders that can't be re-opened, rather than trusting the file blindly.

---

## Principle 3 — Security by default: the safe configuration is the only configuration

**Statement.** Ship the strictest workable Content-Security-Policy, the full security-header set, cross-origin isolation, and a least-privilege runtime — with no opt-out that weakens the defaults.

**Why.** Security that depends on the operator remembering to turn it on is security that is off. A static single-page app that touches the user's whole filesystem via a powerful browser API must earn that power with a hardened delivery layer, so that even a hypothetical injected string has nowhere to go. Defaults are the policy; there is no "insecure mode."

**How it shows up in this codebase.**

- **Strict CSP with no script `unsafe-inline`/`unsafe-eval`.** The nginx config in the [`Dockerfile`](../Dockerfile) sets (verified live):

  ```
  default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none';
  form-action 'self'; img-src 'self' blob: data:; media-src 'self' blob:;
  font-src 'self' data:; style-src 'self' 'unsafe-inline';
  script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:;
  connect-src 'self' blob: data: ws://127.0.0.1:41174 ws://localhost:41174; manifest-src 'self'; upgrade-insecure-requests
  ```

  Scripts get only `'wasm-unsafe-eval'` (needed to compile the WASM decoding engines) — never arbitrary `eval`. To keep the CSP intact, the service worker is registered manually by `registerPwa()` in [`src/shared/stores/pwa.store.ts`](../src/shared/stores/pwa.store.ts) (called from `src/app/main.tsx`) on `window` load, so `vite-plugin-pwa` injects **no inline script**.
- **Full security-header set** via nginx `add_header ... always` (including `Permissions-Policy`), all verified live: `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`, `Cross-Origin-Resource-Policy: same-origin`, `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-Permitted-Cross-Domain-Policies: none`, `X-DNS-Prefetch-Control: off`, `X-Download-Options: noopen`, `Origin-Agent-Cluster: ?1`, and `X-XSS-Protection: 0` (the legacy, footgun-prone auditor is deliberately disabled).
- **Cross-origin isolation** (COOP + COEP + CORP) is on by default — a prerequisite for the WASM decoders and a hard barrier against cross-origin leakage.
- **Least privilege at the edge.** `Permissions-Policy` denies accelerometer, autoplay, browsing-topics, camera, display-capture, encrypted-media, geolocation, gyroscope, interest-cohort, magnetometer, microphone, midi, payment, publickey-credentials-get, screen-wake-lock, serial, sync-xhr, usb, and xr-spatial-tracking; it allows only `self` fullscreen and picture-in-picture for the media viewer.
- **React auto-escaping** handles all metadata/user text; we never `dangerouslySetInnerHTML` untrusted content.
- **Least privilege in the container** (see Principle 9): non-root `nginx` user (`nginx-unprivileged`), read-only root filesystem, dropped capabilities, `no-new-privileges`.

See [SECURITY.md](SECURITY.md) for the complete posture and audit results.

---

## Principle 4 — Data safety: never lose or silently corrupt the user's files

**Statement.** No operation may silently overwrite, destroy, or drop user data. Every mutation is reversible, non-destructive by default, and durably recorded.

**Why.** These are irreplaceable photos. A sorter that occasionally clobbers a file, or that "moves" a file into a void when two files share a name, is worse than useless — it is dangerous. The bar is not "usually correct"; it is "a user can trust it with the only copy of a memory." That trust is earned by defaulting to non-destructive actions, making destructive ones undoable, and making the on-disk record impossible to corrupt through normal use.

**How it shows up in this codebase.**

- **Copy is the default mode.** In [`src/core/session/helpers/initial-state.helpers.ts`](../src/core/session/helpers/initial-state.helpers.ts), `moveMode` initializes to `"copy"` (`initialState`, commented `DEFAULT: COPY`). The destructive Cut/move is opt-in.
- **Collision-safe writes — never overwrite.** `getUniqueFileName()` in [`file-ops.service.ts`](../src/core/files/services/file-ops.service.ts) appends `_1`, `_2`, … when a name already exists in the target folder, so a copy or move can never clobber a same-named file. `fileExists()` probes before every write.
- **Full undo with real reversal.** `undoLastOperation` ([`undo.service.ts`](../src/core/session/services/undo.service.ts), bound to `Ctrl/Cmd+Z`) reverses the *actual* filesystem effect: for Cut it moves the file back to the root and re-acquires a fresh handle; for Copy it deletes the exact duplicate that was created. The undo entry records `createdName` (the real on-disk name, which may differ after a collision suffix), so undo removes the right file, not a guess. The undo stack is bounded to 20 entries (`MAX_UNDO`: the last 19 kept + the new entry); a batch sort is one entry.
- **Handles are never stale after a move.** After a Cut, `applyAssign` re-acquires the handle at its new location (`targetDir.getFileHandle(createdName)`), so subsequent operations act on the file that actually exists.
- **Serialized, atomic-ish DB writes.** Every DB mutation is a read-modify-write funneled through a single promise chain (`enqueue` / `writeChain` in [`db-session.store.ts`](../src/core/db/stores/db-session.store.ts), used by `project-db.store.ts`). Holding down a shortcut key fires many operations, but they execute strictly one at a time, so no update is interleaved and dropped. Each write is `createWritable → write → close`.
- **Corrupt/incompatible DB is reset, not trusted.** `loadProjectState` returns `null` (with a visible warning; a `NEWER` / `NOT_BACKED_UP` sentinel when the file must not be replaced) rather than acting on a bad file, after copying it aside as `.nata-sort-db.unreadable-<time>.json`; the app then rebuilds a fresh, valid database — data-loss is contained to project *state*, never the photos themselves. A database from a newer major version is left untouched and not saved over.
- **Removing a sort folder only removes NATA's own files.** `clearSortFolder` deletes copies it made, moves Cut files back to the opened folder, and keeps the folder on disk if anything else is inside.
- **The operation log is handle-free and bounded.** `SortOperation` is fully serializable (no handles) and the persisted log is capped at `MAX_OPERATIONS = 50`, so the record can always be written and read back safely.

---

## Principle 5 — Resilience & graceful degradation: fail small, never fail silent, never fail total

**Statement.** Any single file, decoder, or subsystem may fail; the app must contain the failure, tell the user, and keep working.

**Why.** Real folders contain surprises: a truncated RAW, a codec the browser can't decode, an image that fails its first decode, a hung WASM worker. A brittle app treats one bad file as a fatal error for the whole session. A resilient one isolates the blast radius to that one file, degrades the affected feature gracefully, and lets the user carry on sorting everything else. With thousands of files at stake, resilience *is* usability.

**How it shows up in this codebase.**

- **A top-level Error Boundary** wraps the app in [`src/app/providers/AppProviders.tsx`](../src/app/providers/AppProviders.tsx) (`GlobalErrorBoundary → ThemeProvider → TooltipProvider → RouterProvider`), so an unexpected render error shows a recovery UI instead of a white screen.
- **RAW decode is defended on every axis** in [`src/app/platform/raw-decoder.ts`](../src/app/platform/raw-decoder.ts) (part of the browser's `DecoderPort`; the engine has no decoder of its own): a 20 s timeout (`LIBRAW_TIMEOUT_MS`), disposal when its worker fails and after each decode, an all-white-output sanity check, and a hard skip for files over 80 MB (`MAX_FULL_DECODE_BYTES`). The embedded-preview decode runs in a small worker pool (`worker-pool.ts`) and falls back to the main thread when workers are unavailable. The HEIC, TIFF, JPEG 2000 and JPEG XL decoders are bounded too (1 GB, 200 megapixels, 30 s, header checked before any pixel memory is allocated), and so is the video engine (workers, read in slices, 100 megapixels, time limits). A failed decode returns `null` — the viewer shows a graceful "preview unavailable" state.
- **Failures don't retry-storm.** The session (`raw-preview.service.ts`) tracks `failedRawDecodes` and never re-attempts a decode that already failed for a given file, so one bad RAW doesn't loop.
- **Preview self-healing.** `recreatePreviewUrl` revokes and recreates a photo's object URL after an `<img>` load error, forcing a fresh decode — some large images fail only on first attempt.
- **Metadata extraction is per-file try/catch.** In `orderByCaptureDate` (`project-scan.service.ts`), a file whose capture date can't be read is simply "left uncached — ordering falls back to the file's mtime." Lazy extraction (`extractOne` in `metadata.service.ts`) is wrapped so a failure `console.warn`s and moves on; a file that cannot even be opened is counted and reported, and the folder still opens.
- **A video the engine cannot read degrades gracefully.** The metadata stays at its defaults, the thumbnail is a plain tile and the player says the file cannot be played; it can still be sorted.
- **Missing folders are skipped, not fatal.** On restore, a DB-listed folder that can't be re-opened produces a toast (`toast.folderNotFound`, e.g. "Folder … not found, skipped") and the session continues.
- **Every user-facing async action** in the session services (`core/session/services`: open, add/remove folder, assign, undo) is wrapped in `try/catch/finally` that surfaces a status toast and clears the loading state — the UI never gets stuck spinning.
- **Browser capability is checked up front.** `pickDirectory` guards `"showDirectoryPicker" in window` and tells Firefox/Safari users to use a Chromium browser, instead of throwing an opaque error.

---

## Principle 6 — Performance & responsiveness: stay fast and interactive at thousands of files

**Statement.** Do the least work necessary, as late as possible, and never block the interaction loop. Read headers not whole files; extract lazily; cache aggressively; bound and cap everything.

**Why.** A folder can hold thousands of high-resolution RAWs and videos. Eagerly decoding all of them, or reading each file end-to-end, would make the app unusable. The user's core loop is *look, press a key, next* — and that loop must feel instant. Performance here is a correctness property of the interaction model, not a nice-to-have.

**How it shows up in this codebase.**

- **Header-only reads.** Image metadata parses only the first 2 MB slice (`MAX_HEADER_BYTES`) in [`src/core/media/services/metadata.service.ts`](../src/core/media/services/metadata.service.ts); the video engine reads a file in slices. We never buffer a whole 40 MB RAW to read a capture date.
- **Lazy, neighbor-aware metadata.** The lazy-extract watcher in [`src/core/session/services/metadata.service.ts`](../src/core/session/services/metadata.service.ts) processes only the photos of the preparation window around the current one (`navWindow`: `[current, +1, -1, +2, +3]` forward, mirrored backward, following the filter), one at a time and dropped when the user has moved on (`navEpoch`), so metadata is ready just before you reach a file, without doing the whole folder up front.
- **Two-layer caching.** Metadata is cached in memory (`metadataByKey`, `metadataCache`) *and* persisted to `.nata-sort-db.json` (`metadataCache`), so reopening a folder is effectively instant — the initial chronological sort reuses cached dates and only reads files it has never seen.
- **Bounded concurrency.** The initial capture-date pass runs a fixed pool of up to 8 workers (`METADATA_CONCURRENCY`), and metadata persistence is `debounce`d to 1500 ms (`METADATA_PERSIST_DEBOUNCE_MS`) — enough parallelism to be fast, capped so we don't thrash the disk or the main thread.
- **Cheap, correct ordering.** `parseCaptureDate` drives a single `sort` with a deterministic tiebreak (`localeCompare` on the key), and falls back to `lastModified` when no date exists.
- **Bounded RAW previews.** [`src/app/platform/raw-decoder.ts`](../src/app/platform/raw-decoder.ts) prefers the *largest embedded JPEG preview* — scanning for `FF D8 FF` SOI markers, ranking candidates by the frame size in their JPEG header, decoding only the widest one scaled by the browser in a worker (`raw-embedded.ts`, `worker-pool.ts`), then re-encoding to `≤ 2048 px` (`MAX_PREVIEW_DIM`) so the cache stays small. Full `libraw` sensor decode (half-size, AHD, sRGB) is only the fallback, only when no sharp embedded preview ≥ 800 px (`SHARP_PREVIEW_MIN_WIDTH`) exists or the user zooms, and never for files > 80 MB.
- **Serialized writes prevent lost work *and* redundant work.** The `writeChain` in `src/core/db/stores/db-session.store.ts` means rapid-fire sorting doesn't spawn overlapping full-file rewrites.
- **Blob-URL discipline.** Preview object URLs are made when a photo is first shown (`photoUrl()` in `shared/lib/photo-url.ts`, a bounded LRU of 400), revoked outside the preparation window (`retainPhotoUrls`) and on reload/close (`revokeAllPhotoUrls`); RAW previews more than 12 places from the photo in view are let go (`RAW_KEPT_AROUND`). Non-previewable formats (e.g. HEIC, before its decoded preview exists) get `null` instead of a wasted allocation — keeping memory flat across long sessions.
- **Prepare ahead, in the direction of travel.** The viewer decodes the next photos in the window two at a time (`useWarmUp`), looks only one ahead for photos of 12 MP and up (`BIG_PHOTO_MP`), and the photo in view has its own RAW decode lane. Separate grid thumbnails were measured and removed because they janked a phone; the grid cells show a still skeleton until the image paints (numbers in [PERFORMANCE_REPORT_2026-12.md](PERFORMANCE_REPORT_2026-12.md)).

---

## Principle 7 — Accessibility & inclusivity: usable by keyboard, by screen reader, on any device, in the user's language

**Statement.** The whole workflow must be operable without a mouse, legible to assistive technology, comfortable on phone and desktop, and localized for its audience.

**Why.** Sorting is a high-repetition task; a keyboard-first flow is faster for *everyone* and essential for people who can't use a pointer. Accessibility is not a compliance checkbox — it directly serves the product's core promise of being a fast, ergonomic sorter. And because the audience is Indonesian, the interface is bilingual (English and Indonesian).

**How it shows up in this codebase.**

- **Full keyboard operation.** Keys `1`–`9` assign folders, `←`/`→` navigate, `Space` advances, `U` jumps to the next unsorted file, and `Ctrl/Cmd+Z` undoes — the entire loop needs no mouse. Handlers live in `useViewerKeys` (viewer), `useEditorKeys` (editor) and `shared/lib/catalog-marks.ts` and call the session actions (`assignPhotoToFolder`, `navigatePhoto`, `jumpToNextUnsorted`, `undoLastOperation`); rating, label and pick/reject are `Shift+0`–`Shift+9`, `P` and `X`.
- **Shortcuts yield to text entry.** Keyboard shortcuts are ignored while typing in an input, so naming a folder never triggers a sort.
- **Screen-reader affordances.** `aria-label`s on navigation and folder-action buttons, labelled `radiogroup`s for theme and language, and a visible focus ring (`focus-visible` / `outline-ring/50`) make state legible to assistive tech and keyboard users alike.
- **Responsive by construction.** The layout follows the width, not the pointer: from 1080 px the folders panel, the viewer/grid canvas and a details panel sit side by side; from 720 px the folders panel and the canvas, with the details panel floating in on request; below 720 px a single column with a fixed bottom `MobileActionBar` (prev/next + one colored button per folder) and swipe navigation (50 px threshold). One codebase serves both.
- **Light/dark theming, accent and reduced motion.** `ThemeProvider` (default dark, `storageKey "nata-sort-theme"`) plus a light/dark choice, an accent and a "Reduce motion" switch in Settings (no system-follow option; `src/app/theme-init.ts` applies them before first paint); the colour tokens are CSS custom properties in [`src/app/styles/tokens.css`](../src/app/styles/tokens.css), light on `:root` and dark on `:root[data-theme="dark"]`, with contrast pairs checked by `bun run check:contrast`.
- **Localized UI.** The interface is bilingual: English by default (`lang="en"`) with Indonesian selectable in Settings; strings live in `locales/{en,id}.json` next to the code that uses them (registered by `src/app/i18n`), and the PWA manifest name is "NATA — Local Photo & Video Sorter." (Code, comments, README, and CHANGELOG remain English — see [Coding conventions](#coding-conventions).)

---

## Principle 8 — Simplicity & a small attack surface: prefer less

**Statement.** Favor the smallest set of dependencies, the simplest architecture, and the least code that solves the problem. Every dependency and every abstraction must earn its place.

**Why.** Every dependency is attack surface, supply-chain risk, and maintenance cost; every abstraction is something a future contributor must learn. A photo sorter does not need a router, a state-management framework per feature, or a backend database. Keeping the system small keeps it auditable — you can hold the whole thing in your head, and `bun audit` has less to worry about. Simplicity is a security control and a longevity strategy.

**How it shows up in this codebase.**

- **A thin router.** There is one working screen: [`src/app/App.tsx`](../src/app/App.tsx) mounts React Router with the `welcome` feature's route (`/`) and the `project` feature's (`/project/:projectId?`) plus a not-found page; routes are discovered from `src/features/*/routes.ts`, and the session routes share one `SessionLayout`. No navigation state to secure beyond that.
- **No backend for the app.** Persistence is a local JSON file, not a server or an embedded DB engine. The only server is nginx serving static files, configured in the [`Dockerfile`](../Dockerfile) — nothing more.
- **One engine, clear boundaries.** The sorter session lives in one framework-free engine, `createSession()` in [`src/core/session/services/session.service.ts`](../src/core/session/services/session.service.ts) (`src/core` has no React, zustand-react, i18next or DOM; `tsconfig.core.json` has no DOM lib, `bun run check:architecture` and oxlint enforce it). Outside code reaches it only through each engine's door (`@/core/<engine>`). The browser side is an adapter in `src/app` (`binding/useSessionFacade.ts`, `platform/*`, `session/*`), and `src/features/*` only draw. Pure services stay separate (`core/db`, `core/media`'s `metadata.service.ts`); small Zustand stores in `src/shared/stores` hold UI state, and `status.store.ts` holds only transient toasts (max 3, auto-expiring). Responsibilities don't smear across the codebase.
- **Dependency hygiene as a security fix.** An earlier audit found the `shadcn` CLI wrongly listed under `dependencies`, dragging a large server-side tree into the *production* graph; it was moved to `devDependencies`, and the UI has since moved off shadcn/Radix to Base UI primitives (`@base-ui/react`) with in-house components. Build-only tooling (including `@modelcontextprotocol/sdk` and `ws` for the MCP server, which the build bundles into `dist/mcp`) stays in `devDependencies`, and transitive advisories are pinned via `overrides` in `package.json`. Result: `bun audit` is kept clean. See [SECURITY.md](SECURITY.md).
- **Runtime image ships only what runs.** The Docker runtime stage carries only nginx, its config, and the built `dist` — no Node, no build toolchain, no dev dependencies. The dev-only SonarQube stack in `docker-compose.yml` sits behind the `development` profile and never starts with a plain `up`.
- **Small, obvious helpers.** File operations are pure functions with no component state (`fileExists`, `getUniqueFileName`, `writeFileTo`, `moveFileHandle`), and `moveFileHandle` prefers the native `handle.move()` and only falls back to copy-then-delete — the simplest correct thing.

---

## Principle 9 — Reproducible & hardened deployment: build it the same way every time, run it with the least privilege

**Statement.** The app builds deterministically from a locked toolchain and runs in a minimal, locked-down, single container with no ambient authority.

**Why.** A deployment you can't reproduce is a deployment you can't trust or audit. And a static site that (in the browser) touches the user's filesystem should run its server with the smallest possible footprint, so a compromise of the container yields as little as possible. Reproducibility and hardening together make the delivered artifact something you can reason about.

**How it shows up in this codebase.**

- **Locked, multi-stage build.** The [`Dockerfile`](../Dockerfile) has two stages: (1) **build** on `oven/bun:1.5.0-alpine` (no Node) (`bun install --frozen-lockfile`, `overrides` live in `package.json`) → `bun run --bun build` (typecheck, `vite build`, MCP package) → `/app/dist`; (2) **runtime** on `nginxinc/nginx-unprivileged:alpine` with the nginx config embedded as a heredoc and `dist` copied to `/usr/share/nginx/html`. The frozen `bun.lock` makes dependency resolution reproducible.
- **Runs as non-root with a healthcheck.** The runtime stage runs as the unprivileged `nginx` user of the `nginx-unprivileged` image, `EXPOSE 8080`, and a `HEALTHCHECK` hitting `/healthz` via `wget --spider`.
- **Container hardening in [`docker-compose.yml`](../docker-compose.yml):** `read_only` root filesystem + `tmpfs /tmp`, `security_opt: no-new-privileges:true`, `cap_drop: ALL`, resource limits (1 CPU / 128 M, 32 M reservation), a healthcheck, `json-file` log rotation (10 m × 3), `restart: unless-stopped`, and port `8080:8080`.
- **A deliberately tiny, correct server.** The nginx config in the [`Dockerfile`](../Dockerfile) serves hashed `/assets/*` immutably and HTML/`sw.js`/manifest with `no-cache`, sets correct `application/wasm` and `.webmanifest` MIME types, allows `GET`/`HEAD` only (`405` otherwise), serves `/.well-known/security.txt`, exposes `/healthz`, does SPA fallback (unknown navigation → `index.html`; missing asset → `404`), and gzip-compresses. There are no environment variables.
- **TLS at the edge, by design.** There is **no separate reverse proxy in the stack** — it deploys as a single container. For public HTTPS, terminate TLS at the platform edge (Cloudflare / load balancer / an existing Caddy or Traefik); HSTS is always sent and browsers honour it over HTTPS. See [DEPLOYMENT.md](DEPLOYMENT.md).

---

## Principle 10 — Maintainability & conventions: optimize for the next contributor

**Statement.** Write typed, linted, conventionally structured code with clear module boundaries and honest comments, so the codebase stays changeable years from now.

**Why.** Code is read far more than it is written, and an open-source project lives or dies by how easily a newcomer can make a safe change. Strong types catch mistakes at the boundary; consistent structure means you always know where a thing lives; comments that explain *why* (not *what*) preserve the reasoning behind non-obvious choices. Maintainability is what keeps every other principle in this document true over time.

**How it shows up in this codebase.**

- **TypeScript throughout, with real domain types.** [`src/core/project/types/project.types.ts`](../src/core/project/types/project.types.ts) defines `PhotoFile`, `SortFolder`, `SortedMapping`, `MoveMode`, `SortOperation`, and `ProjectState` (`PhotoMetadata` is in `src/core/media/types/media.types.ts`); the DB layer narrows untrusted data through explicit type guards (`isValidState`, the `valueOk` predicates in `safeRecord`) rather than casting blindly.
- **Clear module boundaries.** Engine (`core/session/services/session.service.ts`), project model, files and database (`core/project`, `core/files`, `core/db`, `core/catalog`, `core/collections`), config registry (`src/core/media/constants/`, read by `helpers/file-formats.helpers.ts`), browser adapter (`src/app/*`), stores (`src/shared/stores/*`), name-safety (`core/folders/helpers/folder-name.helpers.ts`), and UI (`src/features/*/components`) each own one concern. Pure file helpers carry no React state.
- **Comments explain the *why*.** The most load-bearing decisions are documented in-place: why writes are serialized (`writeChain`), why the DB is treated as untrusted, why every engine is built without `new Function`, why `createdName` is stored for undo, why Copy is the default. These are the comments a maintainer needs.
- **A single source of truth for formats.** New formats are added declaratively in `src/core/media/constants/` (`PHOTO_FORMATS` with `extensions`/`mimeTypes`/`label`/`category`/`previewable`) and consumed via `isSupportedImage`, `isPreviewable`, `getFileFormatInfo` (in `helpers/file-formats.helpers.ts`) — you extend format support in one place.
- **Lint and typecheck are part of the build.** `bun run build` typechecks (`bun check --no-script -b`: app, node, mcp and core projects) then builds; `bun run lint` runs oxlint; `bun run check` adds the architecture, structure, contrast, token and guard-test checks (`check:coverage` is a separate gate). These gates are non-optional in the [Definition of Done](#definition-of-done).
- **Consistent design tokens.** UI styling flows from the design tokens in [`src/app/styles/tokens.css`](../src/app/styles/tokens.css) (following the suite guide in `design-system/`), so components stay visually coherent without colour literals (`bun run check:tokens` fails on them).

---

## Coding conventions

These are the concrete house rules that operationalize Principle 10.

| Area | Convention |
| --- | --- |
| **Language** | TypeScript everywhere. Prefer explicit domain types (`src/features/*/types`) over `any`; narrow untrusted data with type guards, not casts. |
| **Runtime & package manager** | bun 1.5.0+ only (`bun.lock`; `bun test`, `bun check`, `bun fmt`; scripts are `.ts` files run with bun), Node 22.23.4+ for tooling that needs it, Node 24+ to run the packed MCP server. Use `--frozen-lockfile` in CI/Docker. |
| **Modules** | One concern per module. Logic that is not about drawing lives in `src/core` (no React, DOM or i18next; imported only through each engine's door, `@/core/<engine>`); browser-only code in `src/app`; `src/features/*` is UI, one folder per module, imported by another module only through its `index.ts`. Pure helpers stay pure and stateless. |
| **Structure** | In `src/core` and `src/features`: one folder per kind (`constants`, `types`, `helpers`, `schemas`, `services`, `stores`, plus `contexts`, `hooks`, `components`, `pages` in features), one suffixed kebab-case file per topic (`<topic>.<kind>.ts`), explicit-export barrels, at most 300 lines per file (120 for a page), tests under `tests/`. Checked by `bun run check:structure` and the oxlint rule `nata/structure`. |
| **State** | Session state in the engine (`createSession`), bound to React by `useSessionFacade`; small Zustand stores in `src/shared/stores` for cross-cutting UI state (toasts, view mode, PWA, settings). Don't scatter global state. |
| **Comments** | Explain *why*, especially for non-obvious safety/perf decisions. Keep them accurate — a wrong comment is a bug. |
| **Language of text** | Code, comments, README, CHANGELOG in **English**; user-facing UI copy is bilingual, English and Indonesian (`locales/en.json` + `locales/id.json`, rendered with `t()`). |
| **UI components** | Compose the in-house primitives from `src/shared/components/ui/` (built on Base UI); style via OKLCH tokens and Tailwind utilities (`cn()` from `src/shared/lib/utils.ts`), not ad-hoc hex values. |
| **Formats** | Add support declaratively in `src/core/media/constants/`; never hard-code extension checks elsewhere. |
| **Security invariants** | Never weaken the CSP or add `connect-src` egress for user content. Never `dangerouslySetInnerHTML` untrusted data. Render SVG only via `<img>`. Keep the operation log handle-free and serializable. |
| **Filesystem writes** | Route DB writes through `src/core/db/stores/project-db.store.ts` (the `enqueue`/`writeChain`), and shared-catalog writes through `catalog.service.ts`; never overwrite a user file — go through `getUniqueFileName`. |
| **Resources** | Create object URLs deliberately and revoke them (`revokeAllUrls`, `recreatePreviewUrl`); terminate WASM workers after use. |
| **Errors** | Wrap user-facing async in `try/catch/finally`, surface a status toast, clear loading state. Never let a single bad file abort the session. |
| **Dependencies** | Keep the production graph minimal; build-only tools belong in `devDependencies`. Any new dependency must survive `bun audit`. |

---

## Decision-making guide

When a change forces a trade-off, resolve it in this order. Higher rules win.

1. **Privacy first (Principle 1).** If an option would send, log, or leak user content off-device, it is off the table — no matter how convenient. There is no feature worth breaking the local-first promise.
2. **Data safety over everything downstream (Principle 4).** Given a choice, pick the option that cannot lose or corrupt a user's file. Default to non-destructive; make destructive actions undoable; never overwrite silently.
3. **Security by default over convenience (Principles 2, 3).** Don't relax the CSP, widen egress, skip input validation, or grant the container more privilege to make something easier. Treat all external input as hostile.
4. **Resilience over feature completeness (Principle 5).** A feature that can take down the whole session is worse than a smaller feature that degrades gracefully. Contain failure to one file.
5. **Simplicity over cleverness (Principle 8).** Prefer the smallest dependency footprint and the least code. A new dependency or abstraction must clearly earn its place, including its `bun audit` cost.
6. **Then optimize for performance, accessibility, and DX (Principles 6, 7, 10)** — within the constraints above. These matter enormously, but never by violating a higher rule.

A useful test for any proposal: *"Does this keep bytes on-device, keep the user's files safe, keep the defaults secure, and keep the failure blast-radius to one file?"* If not, redesign it until it does.

---

## Definition of Done

A change is not done until all of the following hold. This is the shared checklist for any pull request.

- [ ] **`bun audit` is clean** — "No known vulnerabilities found" for both the full tree and `--prod`. New advisories are fixed or pinned via `overrides`, and build-only tooling stays out of production `dependencies`.
- [ ] **Build passes** — `bun run build` (typecheck + production build) succeeds with no type errors.
- [ ] **Lint passes** — `bun run lint` (oxlint, warnings denied) is clean; `bun run check` (lint, typecheck, architecture, structure, contrast, tokens, guard tests) is the full gate; `bun run format:check` is clean.
- [ ] **Tests pass** — `bun run test` (`bun test --parallel`, happy-dom), `bun run test:coverage` then `bun run check:coverage` (every area stays at 100% of lines), and, for UI changes, `bun run test:e2e` (Playwright).
- [ ] **Privacy preserved** — no new network egress of user content; `connect-src` unchanged; no telemetry/analytics added.
- [ ] **Input still zero-trusted** — new external data (files, DB fields, names) is validated, bounded, and sanitized; no new prototype-pollution or unbounded-memory path.
- [ ] **Security headers/CSP intact** — no weakening of the CSP or the header set; no inline script introduced; SVG/untrusted HTML still rendered inertly.
- [ ] **Data safety upheld** — no path that can silently overwrite or lose a file; destructive actions remain undoable; DB writes still go through the serialized `writeChain`.
- [ ] **Failure contained** — new async paths have `try/catch/finally`, surface a status, and don't abort the session; new decoders/loops are timeout- and retry-bounded.
- [ ] **Performance respected** — no eager whole-file reads or whole-folder decoding on the hot path; caching and concurrency caps honored.
- [ ] **Accessible & responsive** — keyboard operable, `aria-label`s where needed, works on mobile and desktop, light and dark; UI strings added to both `en` and `id` locale files.
- [ ] **Maintainable** — typed, conventionally located, comments explain non-obvious *why*; formats/config changes made in their single source of truth.
- [ ] **Docs updated** — if behavior, deployment, or security posture changed, the relevant docs ([README](../README.md), [CHANGELOG](../CHANGELOG.md), [ARCHITECTURE.md](ARCHITECTURE.md), [SECURITY.md](SECURITY.md), [DEPLOYMENT.md](DEPLOYMENT.md)) are updated to match.

---

*This is a living document. When a decision teaches us something new about how NATA should be built, we write it down here.*
