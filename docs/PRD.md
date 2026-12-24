# Product Requirements Document — NATA

A product-level specification for NATA, a 100% client-side, keyboard-driven photo & video sorter that runs entirely in the browser and never uploads a byte.

Version 2.12.0 · Last updated 2026-12-24 · Status: Living document

> **Guiding principles.** This product and its codebase follow six code principles — **Clean Code**, **YAGNI**, **DRY**, **KISS**, **Semantic** naming/HTML, and **A11y** (accessibility). The requirements deliberately prioritize a small, focused, accessible product with no feature bloat (YAGNI/A11y). Full definitions: **[PRINCIPLES.md](PRINCIPLES.md)**.

---

## Table of contents

1. [Executive summary & product vision](#1-executive-summary--product-vision)
2. [Problem statement](#2-problem-statement)
3. [Goals & non-goals](#3-goals--non-goals)
4. [Target users & personas](#4-target-users--personas)
5. [User journeys & user stories](#5-user-journeys--user-stories)
6. [Functional requirements (MoSCoW)](#6-functional-requirements-moscow)
7. [Non-functional requirements](#7-non-functional-requirements)
8. [Success metrics & KPIs](#8-success-metrics--kpis)
9. [Release scope & milestones](#9-release-scope--milestones)
10. [Assumptions, dependencies & risks](#10-assumptions-dependencies--risks)
11. [Out of scope & future ideas](#11-out-of-scope--future-ideas)
12. [Appendix — glossary & references](#12-appendix--glossary--references)

---

## 1. Executive summary & product vision

**NATA** is a browser-based application that lets a person open a local
folder of photos and videos, review each file in chronological order, and file
it into a destination sub-folder using single-key shortcuts (the first nine folders get the keys `1`–`9`; any folder's key can be rebound).
Files are copied or moved directly on the local disk through the
[File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API).

The defining characteristic of the product is that **nothing is uploaded**.
There is no backend that processes user media, no telemetry, and no network
egress during use. The web server (see [DEPLOYMENT.md](DEPLOYMENT.md)) exists
only to deliver the static application shell; every image decode, metadata read,
and file operation happens inside the user's own browser sandbox against the
user's own file handles.

### Vision statement

> Give anyone with a large local media library a fast, private, and delightful
> way to triage thousands of files — as quickly as they can press a number key —
> without surrendering their photos to a cloud service.

### What makes it distinctive

| Pillar | What it means in practice |
| --- | --- |
| **Local-first & private** | All processing is client-side via `window.showDirectoryPicker`. No uploads, no accounts, no tracking. |
| **Keyboard-native speed** | Keys `1`–`9` assign the current file; `←`/`→`/`Space` navigate; `U` jumps to the next unsorted file; `Ctrl/Cmd+Z` undoes; `Shift+0`–`Shift+5`, `Shift+6`–`Shift+9`, `P`, `X` mark rating, colour label and pick/reject. |
| **Broad format fluency** | Standard raster, SVG, a deep list of camera RAW formats, and common video containers — including a robust RAW-preview pipeline. |
| **Resilient & recoverable** | Copy/Cut with full undo, collision-safe naming, and an auto-persisted project database written inside the opened folder. |
| **Installable & offline** | A PWA with a precaching service worker: install it, then keep sorting with no network. |
| **Hardened by default** | Strict Content-Security-Policy, cross-origin isolation, and a defense-in-depth server and container (see [SECURITY.md](SECURITY.md)). |
| **Suite-ready & agent-ready** | Marks live in the shared catalog `.creative-suite.json`, read by RONA and KALA; an opt-in MCP server lets an AI agent sort through the open tab, over a loopback WebSocket only. |

### Current state (2.12.0; first written at v2.0.1)

The product was a **single-view application**. Since 2.3.0 it has a thin React Router (today `/` is the start (welcome) page and `/project/:projectId?` the project page, two pages of one sorter screen, so the start screen swaps for the workspace in place), and since 2.8.0 a shared catalog, a grid view with a filter menu, and an MCP server; the current release is 2.12.0. Its core triage workflow is feature-complete. Version 2.0 introduced
chronological ordering, undo, PWA/offline support, lazy cached metadata, and
collision-safe file operations; version 2.0.1 hardened the RAW-preview pipeline
against decoder hangs and truncated embedded previews. A dedicated security and
deployment hardening pass replaced the previous nginx-based container with a
single hardened Node/Express static server (since replaced by an unprivileged
nginx configured inside the `Dockerfile`; `server/` was removed). The code is
a headless engine (`src/core`, plain TypeScript with no React or DOM) behind an
adapter (`src/app`) and UI-only features (`src/features`); see
[ARCHITECTURE.md](ARCHITECTURE.md).

---

## 2. Problem statement

### The situation

Anyone who shoots regularly — photographers, videographers, content creators,
parents with a phone full of family photos — accumulates **large, unsorted
local libraries**: an SD-card dump, a "to-sort" desktop folder, an import from a
phone. The raw material is chronological chaos: keepers mixed with rejects,
RAW+JPEG pairs, screen recordings, and dozens of formats.

### Why existing tools fall short

- **Cloud photo services** (upload-first galleries) require handing every file
  to a third party, consume bandwidth and storage quotas, and create privacy and
  data-residency concerns. For sensitive, professional, or simply private
  material, uploading is a non-starter.
- **Desktop DAM / catalog software** (heavyweight asset managers) is powerful
  but slow to open, opinionated about catalogs and imports, often paid, and far
  more than is needed for the narrow job of *"look at each file and drop it into
  the right pile."*
- **The OS file manager** is private and local, but slow for triage: it has no
  chronological media ordering, weak inline preview for RAW and many video
  formats, no single-key filing, and no undo tuned for a sort workflow.

### The gap

There is no lightweight, private, **keyboard-first** tool that:

1. Works on files exactly where they already live on disk;
2. Presents them in true **capture-time chronological order**;
3. Previews the widest realistic range of formats (RAW and video included);
4. Lets a user file each item with a single keystroke, with copy/move and undo;
5. Requires **zero uploads, accounts, installs, or configuration**; and
6. Can be installed and used **offline**.

### The consequence of not solving it

Users either (a) leave libraries unsorted indefinitely, (b) pay for and learn
heavyweight software, or (c) compromise privacy by uploading to a cloud sorter.
NATA exists to remove that trade-off.

---

## 3. Goals & non-goals

### 3.1 Product goals

| # | Goal | Rationale |
| --- | --- | --- |
| G1 | **Absolute privacy** — no file ever leaves the device; no telemetry or network egress during use. | The core differentiator and trust anchor. |
| G2 | **Fast keyboard triage** — a user can sort a file in a single keystroke and move through a library rapidly. | Speed is the reason to choose this over a file manager. |
| G3 | **Format breadth** — preview and sort standard raster, SVG, camera RAW, and common video without external tools. | Real libraries are heterogeneous; RAW and video are table stakes for creators. |
| G4 | **Reversibility & data safety** — never silently overwrite; always allow undo; persist and restore project state. | Users must trust the tool with real files. |
| G5 | **Resilience** — recover gracefully from decoder hangs, corrupt state files, and unsupported formats. | Robustness on messy real-world input. |
| G6 | **Zero-friction access** — no install, no account, no config; installable as a PWA; works offline. | Lower the barrier to first use to near zero. |
| G7 | **Security by default** — strict CSP, cross-origin isolation, hardened server & container, audited dependencies. | Handling untrusted media in-browser demands a hardened posture. |

### 3.2 Non-goals (deliberate limitations)

| # | Non-goal | Why it is out of scope |
| --- | --- | --- |
| N1 | **Cloud sync / accounts / sharing.** | Directly contradicts G1 (privacy/local-first). |
| N2 | **Photo editing / RAW development / retouching.** | The product triages and files; it does not edit pixels. |
| N3 | **Recursive/library-wide indexing.** | The workflow deliberately scans only the **top level** of the opened folder to keep the mental model and performance simple. |
| N4 | **A full DAM: ratings, tags, keywords, catalogs, search.** | Out of the "file into piles" scope; may be revisited (see §11). (Since 2.8.0: lightweight rating, colour label, and pick/reject flag marks exist in the shared catalog `.creative-suite.json`, with a filter menu; keywords, tags, and search remain out of scope.) |
| N5 | **Cross-browser parity with Firefox/Safari.** | The File System Access API is Chromium-only; a fallback would fundamentally change the architecture. |
| N6 | **Server-side media processing.** | There is no backend that touches user files; the server ships only static assets. |
| N7 | **Multi-user collaboration / permissions.** | Single-user, single-device tool by design. |

---

## 4. Target users & personas

NATA targets individuals who own **large local media libraries** and
value speed and privacy. It assumes a Chromium-based desktop browser as the
primary environment, with a usable mobile experience as a secondary surface.

### Persona A — "Rara", the working photographer/creator

- **Context:** Shoots weddings and events; comes home with SD cards containing
  thousands of RAW files (Canon CR3, Sony ARW) plus a few clips.
- **Needs:** Rapidly separate keepers, rejects, and client-specific sets before
  any editing; must see a **sharp RAW preview** without importing into a catalog;
  cannot risk uploading client material.
- **Pain today:** Catalog software is slow to import; the OS viewer can't preview
  RAW well; cloud tools are a privacy and contract risk.
- **How NATA helps:** Opens the card folder, sees files in capture order
  with embedded-JPEG RAW previews, and files each into `Keep` / `Reject` /
  `Client-A` with keys `1`–`3`, using Cut to physically move rejects out.

### Persona B — "Deni", the privacy-conscious individual

- **Context:** Wants to organize a personal/family photo dump but refuses to
  upload private images to any cloud service.
- **Needs:** A tool that provably keeps everything local; simple copy-based
  sorting so originals are never at risk; something he can verify is offline.
- **How NATA helps:** Runs entirely client-side; can be installed as a
  PWA and used with networking disabled; the strict CSP and no-egress design are
  documented in [SECURITY.md](SECURITY.md).

### Persona C — "Mira", the offline / low-connectivity user

- **Context:** Travels or works in places with no reliable internet; wants to
  sort on a laptop during downtime.
- **Needs:** The app must fully function without a network after first load.
- **How NATA helps:** As an installable PWA with a Workbox precache
  (including the decoding engines), it launches and operates offline.

### Persona D — "Anton", the phone-first casual sorter

- **Context:** Occasionally triages screenshots and clips on a Chromium mobile
  browser.
- **Needs:** Touch-friendly navigation and one-tap filing.
- **How NATA helps:** The phone layout offers a fixed bottom action bar, a
  one-tap row with one colored button per folder under the photo, marks laid
  over the photo, and swipe navigation.
- **Note:** Mobile support depends on File System Access API availability in the
  mobile browser; desktop remains the primary target.

### Persona summary

| Persona | Primary driver | Key features relied on | Surface |
| --- | --- | --- | --- |
| A — Photographer/creator | Speed + RAW/video breadth | RAW preview, chronological order, Cut mode, undo | Desktop |
| B — Privacy-conscious | Local-only guarantee | No-egress design, Copy mode, PWA | Desktop |
| C — Offline user | Works without network | PWA precache, offline decode | Desktop |
| D — Casual mobile | Touch triage | Bottom action bar, one-tap folder row, swipe nav | Mobile |

---

## 5. User journeys & user stories

### 5.1 Primary journey — "Sort a folder of photos"

```mermaid
flowchart TD
    A[Open app in Chromium browser] --> B[Click 'Open folder']
    B --> C[Grant read/write permission via showDirectoryPicker]
    C --> D[App scans TOP-LEVEL images & videos]
    D --> E[Restore .nata-sort-db.json if present]
    E --> F[Files shown in chronological capture order]
    F --> G[Create sort sub-folders 1..9]
    G --> H[Preview current file + view metadata]
    H --> I{Press 1-9 to file}
    I -->|Copy mode| J[Duplicate into target sub-folder]
    I -->|Cut mode| K[Move into target sub-folder]
    J --> L[Auto-advance; state persisted]
    K --> L
    L --> M{More files?}
    M -->|Yes, U jumps to next unsorted| H
    M -->|No| N[All-sorted completion state]
    H -->|Ctrl/Cmd+Z| O[Undo last sort, reverse copy/move]
    O --> H
```

### 5.2 Epics and user stories with acceptance criteria

Acceptance criteria use Given/When/Then. IDs are referenced by the requirements
table in §6.

---

#### Epic 1 — Access local files privately

**US-1.1 — Open a local folder**

> As a user, I want to open a local folder so I can sort the media inside it.

- **AC-1.1.1** Given a Chromium browser, when I trigger "Open folder," then the
  native `showDirectoryPicker` prompt appears and, on grant, the app receives a
  directory handle.
- **AC-1.1.2** Given a granted folder, when scanning completes, then only
  **top-level** images and videos are listed (subfolders are not recursed).
- **AC-1.1.3** Given any point during use, then no file content is transmitted
  over the network (verifiable: no upload requests are issued).
- **AC-1.1.4** Given an unsupported browser (Firefox/Safari), when I load the
  app, then I am informed the File System Access API is unavailable rather than
  silently failing.

**US-1.2 — Restore prior work**

> As a returning user, I want my previous sort state restored automatically.

- **AC-1.2.1** Given a folder that already contains `.nata-sort-db.json`, when
  I reopen it, then folders, per-file sort mapping, move mode, and `currentIndex`
  are restored.
- **AC-1.2.2** Given a missing, corrupt, or incompatible-version database, when
  it is loaded, then it is reset to defaults and a **visible warning** is shown.
- **AC-1.2.3** Given a recent project (listed on the start screen, which can
  rename or remove it), when I reopen it or reload the page at its own
  `/project/<id>` URL, then the browser's permission is asked again and the
  project resumes; leaving the project page for another route asks for
  confirmation first.

---

#### Epic 2 — Review files efficiently

**US-2.1 — Chronological ordering**

> As a user, I want files ordered by capture time so I review them in the order
> they happened.

- **AC-2.1.1** Given images with EXIF `DateTimeOriginal`, when the list is built,
  then they are ordered by that capture time.
- **AC-2.1.2** Given videos, when ordering, then the container's date tags are
  used as the sort key.
- **AC-2.1.3** Given a file with no readable capture date, then the file's
  `lastModified` timestamp is used as the fallback key.

**US-2.2 — Preview a wide range of formats**

> As a user, I want to preview standard images, RAW, SVG, and video inline.

- **AC-2.2.1** Given a standard raster image (JPEG/PNG/WebP/AVIF/GIF/BMP, and
  JPEG XL in Chrome/Edge 155+) or SVG, when selected, then it previews inline.
- **AC-2.2.2** Given a RAW file, when selected, then the app extracts and shows
  the largest embedded JPEG preview (upright, whatever its orientation tag); if
  it is not sharp enough, a full LibRaw decode replaces it once the photo
  has stayed in view for a moment or is zoomed past 100% (subject to size/timeout
  guards).
- **AC-2.2.3** Given a video, when selected, then it previews using the native
  player, or NATA's own player when the browser cannot; a codec neither NATA nor
  the device decodes is named in a message.
- **AC-2.2.4** Given a HEIC/HEIF, TIFF or JPEG 2000 file, then the app decodes
  a preview on the device; beyond its limits (1 GB, 200 megapixels, 30 s, or an
  unsupported colour layout) it shows "Preview unavailable" and stays sortable.
- **AC-2.2.5** Given a RAW decode that hangs or fails, then a 20s timeout, worker
  termination, and error handling ensure the UI recovers and remains responsive.

**US-2.3 — Inspect metadata**

> As a user, I want to see technical metadata to judge each file.

- **AC-2.3.1** Given an image, then the metadata panel shows available EXIF:
  camera make/model, lens, ISO, shutter, aperture, focal length, date,
  dimensions, and megapixels.
- **AC-2.3.2** Given a video, then the panel shows duration, fps, codecs,
  bitrate, dimensions, date and camera (read by the video engine) where available.
- **AC-2.3.3** Given navigation to a file, then metadata is extracted **lazily**
  (the current file plus the few photos ahead and behind it), read header-only for
  images (first 2MB), and **cached** in memory and in the project database.

**US-2.4 — Step through photos without waiting**

> As a user, I want the next photo to be ready when I press the key.

- **AC-2.4.1** Given I step forward, then the photos ahead of the current one (and
  the one behind) are prepared in that order; after two steps back in a row the
  preparation turns to face backwards, and it follows the active filter.
- **AC-2.4.2** Given a long session, then previews, RAW previews and filmstrip
  images far from the photo in view are released, so memory stays bounded.

---

#### Epic 3 — Sort with keyboard speed

**US-3.1 — File into folders with number keys**

> As a user, I want to press `1`–`9` to file the current item instantly.

- **AC-3.1.1** Given one or more sort folders, when I press its number key, then
  the current file is copied or moved into that folder per the active mode.
- **AC-3.1.2** Given a successful sort, then the view auto-advances and the
  mapping is persisted.
- **AC-3.1.3** Given focus is inside a text input, then number/navigation
  shortcuts are **ignored** (so folder names can be typed).

**US-3.2 — Choose Copy or Cut**

> As a user, I want to duplicate or move files depending on my workflow.

- **AC-3.2.1** Given the default state, then the mode is **Copy** (original
  stays; a duplicate is written to the target).
- **AC-3.2.2** Given Cut mode, when I sort, then the file is moved (native
  `handle.move()` when available, else copy-then-delete) and its file handle is re-acquired at the new location.

**US-3.3 — Never overwrite silently**

> As a user, I want to be sure sorting never destroys an existing file.

- **AC-3.3.1** Given a target folder that already contains a file with the same
  name, when I sort, then a `_1`, `_2`, … suffix is appended instead of
  overwriting.

**US-3.4 — Undo a mistake**

> As a user, I want to undo my last sort.

- **AC-3.4.1** Given at least one sort has occurred, when I press `Ctrl/Cmd+Z`,
  then the last operation is fully reversed (copy removed, or moved file restored
  to source).
- **AC-3.4.2** Given repeated undos, then up to **20** operations can be undone
  from the undo stack (one entry per single or batch sort).

**US-3.5 — Skip to the next unsorted**

> As a user, I want to jump past already-sorted files.

- **AC-3.5.1** Given some files are already sorted, when I press `U`, then the
  view moves to the next unsorted file.
- **AC-3.5.2** Given every file is sorted, then an **"all sorted"** completion
  state is shown.

**US-3.6 — Navigate freely**

> As a user, I want to move between files by keyboard, mouse, and touch.

- **AC-3.6.1** Given the viewer, then `←`/`→` move previous/next and `Space`
  advances.
- **AC-3.6.2** Given a touch device, then a horizontal swipe (≥50px threshold)
  navigates previous/next.

---

#### Epic 4 — Manage sort destinations

**US-4.1 — Create and manage folders**

> As a user, I want to create the destination folders I'll sort into.

- **AC-4.1.1** Given the folder manager, when I add a folder, then a sub-folder is
  created inside the opened folder and assigned a color (one of seven presets, or a custom colour from the colour picker) and, for the first nine
  folders, the shortcut `1`–`9`. A folder's key can be rebound to any key that is
  not reserved (`U`, `P`, `X`, `Space`, arrows, `Esc`, `Enter`, `Tab`, `?`) or used by
  another folder. A directory that already exists under that name is refused, never adopted.
- **AC-4.1.2** Given an invalid folder name (path separators, reserved/device
  names such as `CON`/`PRN`/`AUX`/`NUL`/`COM1`–`9`/`LPT1`–`9`, control chars,
  `.`/`..`, trailing dot/space, or > 200 chars), then it is **rejected** before
  creation.
- **AC-4.1.3** Given a sort folder, when I remove it, then only files NATA put there
  are cleared (copies deleted, cut files moved back to the opened folder), the
  folder stays on disk if anything else is in it, and its mappings and undo
  entries are dropped.

---

#### Epic 5 — Persistence, offline, and trust

**US-5.1 — Auto-persist project state**

> As a user, I want my progress saved without thinking about it.

- **AC-5.1.1** Given any state-changing action, then the project state is written
  to `.nata-sort-db.json` inside the opened folder.
- **AC-5.1.2** Given rapid consecutive actions (e.g. holding a key), then writes
  are serialized through a single promise chain so no update is dropped.
- **AC-5.1.3** Given the recent-operation log, then it is capped at **50**
  entries and stores **no** file handles (fully serializable).

**US-5.2 — Install and work offline**

> As a user, I want to install the app and use it without a network.

- **AC-5.2.1** Given a supported browser, then the app is installable as a PWA
  (standalone display).
- **AC-5.2.2** Given the app has been loaded once, then it launches and functions
  offline, including RAW, HEIC, TIFF and JPEG 2000 decoding (their decoders are precached).

**US-5.3 — Trust the privacy & security posture**

> As a privacy-conscious user, I want assurance nothing leaks.

- **AC-5.3.1** Given the running app, then a strict CSP with no `unsafe-inline`/
  `unsafe-eval` for scripts (only `wasm-unsafe-eval` for WASM) is enforced.
- **AC-5.3.2** Given any user-supplied SVG, then it is rendered via
  `<img src=blob:>` so embedded scripts never execute.
- **AC-5.3.3** Given any metadata or user text, then it is auto-escaped by React
  on render.

---

#### Epic 6 — Mark, filter, batch, and hand over to an agent

**US-6.1 — Mark a file**

> As a user, I want to rate, label, and pick or reject a file while I sort.

- **AC-6.1.1** Given the current file, when I press `Shift+0`–`Shift+5`,
  `Shift+6`–`Shift+9`, `P`, or `X`, then its rating, colour label (red, yellow,
  green, blue, purple, or a custom colour), or pick/reject flag is set (pressing the same one again toggles it
  off) and written to the shared catalog `.creative-suite.json`.
- **AC-6.1.2** Given a damaged or newer-schema catalog, then it is never
  overwritten silently: a banner offers restore from backup or a fresh start.

**US-6.2 — Filter and batch**

> As a user, I want to narrow the view and sort several files at once.

- **AC-6.2.1** Given the top bar's Filter button (in the grid and the single view),
  when I set the filter menu (minimum rating, flag, labels incl. any custom colour,
  unsorted only, sort folders), then only matching files are shown in the grid and
  filmstrip and `←`/`→`/`U` stay inside that view; the button wears a dot and the
  menu shows Reset while a filter is on, and an empty result offers "Reset filters".
- **AC-6.2.2** Given a multi-selection in the grid (the check on each photo,
  Shift+click range, long press on touch, `Ctrl/Cmd+A`), when I sort or mark, then
  the whole selection is filed in one batch and undone as one entry.

**US-6.3 — Let an AI agent sort**

> As a user, I want an AI agent to sort through the app I have open.

- **AC-6.3.1** Given Settings → MCP is switched on, then the agent reaches the tab
  only through a loopback WebSocket; Cut, deleting a folder, and sorting more than
  20 files ask for confirmation, and each call is logged in `.nata-sort-mcp-log.jsonl`.

---

#### Epic 7 — Sort on a phone

**US-7.1 — One-handed triage**

> As a phone user, I want to mark and file a photo with a tap.

- **AC-7.1.1** Given the single view below 720 px, then the rating, label and flag
  rows lie over the photo's lower edge, a round button hides or shows the
  filmstrip, and a one-tap row under it files the photo into a folder.
- **AC-7.1.2** Given the grid, then it has no folder row until photos are selected;
  a dock then offers the marks and one-tap folder buttons for the whole selection.
- **AC-7.1.3** Given a sheet (folders, details), then pulling it down closes it.

---

## 6. Functional requirements (MoSCoW)

Priorities: **Must** = required for the product to fulfill its purpose (all
shipped by v2.0.1); **Should** = important, largely shipped; **Could** =
desirable future enhancements; **Won't** = explicitly excluded for now.

### 6.1 Must have

| ID | Requirement | Stories | Status |
| --- | --- | --- | --- |
| FR-M1 | Open a local folder via File System Access API; nothing uploaded. | US-1.1 | Shipped |
| FR-M2 | Scan **top-level** images & videos only (non-recursive). | US-1.1 | Shipped |
| FR-M3 | Chronological ordering by capture date, with `lastModified` fallback. | US-2.1 | Shipped |
| FR-M4 | Inline preview for standard raster and SVG. | US-2.2 | Shipped |
| FR-M5 | RAW preview via largest embedded JPEG, with a LibRaw full-decode fallback and guards (size/timeout/worker termination). | US-2.2 | Shipped |
| FR-M6 | Video preview: in the browser's player when it can, else in NATA's own player (no conversion). | US-2.2 | Shipped (own player since 2.12.0) |
| FR-M7 | Sort with keys `1`–`9` into folders; auto-advance. | US-3.1 | Shipped |
| FR-M8 | Copy mode (default) and Cut mode (move). | US-3.2 | Shipped |
| FR-M9 | Filename-collision-safe writes (`_1`, `_2`, … suffixes). | US-3.3 | Shipped |
| FR-M10 | Undo last sort with full copy/move reversal (stack ≤ 20). | US-3.4 | Shipped |
| FR-M11 | Create/manage sort sub-folders with shortcut + color; validated names. | US-4.1 | Shipped |
| FR-M12 | Auto-persist project state to `.nata-sort-db.json` (serialized writes). | US-5.1 | Shipped |
| FR-M13 | Reset corrupt/incompatible DB with a visible warning; sanitize on load. | US-1.2 | Shipped |
| FR-M14 | Keyboard navigation (`←`/`→`/`Space`) and shortcut suppression in inputs. | US-3.6, US-3.1 | Shipped |
| FR-M15 | Strict CSP, cross-origin isolation, and full security-header set. | US-5.3 | Shipped |

### 6.2 Should have

| ID | Requirement | Stories | Status |
| --- | --- | --- | --- |
| FR-S1 | Metadata panel for images (EXIF) and video (video engine). | US-2.3 | Shipped |
| FR-S2 | Lazy, header-only, cached metadata extraction (memory + DB). | US-2.3 | Shipped |
| FR-S3 | Jump to next unsorted (`U`) and "all sorted" completion state. | US-3.5 | Shipped |
| FR-S4 | Installable PWA with offline precache (decoding engines included). | US-5.2 | Shipped |
| FR-S5 | Recent operation log (≤ 50, serializable) and stats. | US-5.1 | Shipped |
| FR-S6 | Responsive desktop (folders panel, canvas, details panel from 1080 px) & phone (bottom action bar, sheets, swipe) layouts. | US-3.6 | Shipped |
| FR-S7 | Light/dark theme (default dark; no system-follow option) and an accent colour. | — | Shipped |
| FR-S8 | Graceful degradation when a video cannot be read: default metadata, still sortable. | US-2.3 | Shipped |
| FR-S9 | Automatic image-preview retry on load failure. | US-2.2 | Shipped |
| FR-S10 | Rating, colour label, and pick/reject flag in the shared catalog `.creative-suite.json`; the top bar's filter menu (rating, flag, label, unsorted, folder) over grid and filmstrip. | US-6.1, US-6.2 | Shipped (2.8.0; filter menu and folder filter since) |
| FR-S11 | Grid view with multi-select and batch sort. | US-6.2 | Shipped (2.1.0) |
| FR-S12 | Customizable folder shortcuts. | US-4.1 | Shipped (2.3.0) |
| FR-S13 | Opt-in MCP server (tools, loopback bridge, confirmation for destructive calls, audit log). | US-6.3 | Shipped (2.8.0) |
| FR-S14 | Recent projects (rename, remove), project URLs with a resume screen, and reload when `.nata-sort-db.json` changes outside the app. | US-1.2 | Shipped |
| FR-S15 | Custom colours (a colour picker with hex field and eyedropper) for sort folders and colour labels. | US-4.1, US-6.1 | Shipped (unreleased) |
| FR-S16 | Phone layout of the single view: marks over the photo, filmstrip toggle, one-tap folder row, pull-down sheets; selection dock in the grid. | US-7.1 | Shipped (unreleased) |
| FR-S17 | Preparation window: metadata, image decode and RAW preview are prepared ahead in the direction of travel and released outside it. | US-2.4 | Shipped (unreleased) |

### 6.3 Could have (candidate future work)

| ID | Requirement | Notes |
| --- | --- | --- |
| FR-C1 | Redo (forward of undo) in addition to undo. | Natural complement to FR-M10. |
| FR-C2 | Configurable/extended shortcuts beyond `1`–`9` (e.g. more than 9 folders). | Shipped in 2.3.0: any non-reserved key can be bound; folders past the ninth start without a key. |
| FR-C3 | Bulk/multi-select filing. | Shipped in 2.1.0: grid view with multi-select and batch sort. |
| FR-C4 | HEIC decode support if/when a viable in-browser decoder is available. | Shipped (the browser or the device decodes), with TIFF, JPEG 2000 and JPEG XL. |
| FR-C5 | Ratings/flags or lightweight tags. | Ratings, colour labels, and flags shipped in 2.8.0 via the shared catalog; tags and keywords did not (see N4). |
| FR-C6 | Optional recursive scan mode. | Would relax N3 behind a toggle. |
| FR-C7 | Export/import of the project database or a sort report. | Portability/audit. |

### 6.4 Won't have (this product, for now)

| ID | Excluded | Rationale |
| --- | --- | --- |
| FR-W1 | Cloud upload, sync, accounts, or sharing. | Contradicts G1 / N1. |
| FR-W2 | Pixel editing / RAW development. | N2. |
| FR-W3 | Firefox/Safari support. | File System Access API is Chromium-only (N5). |
| FR-W4 | Server-side media processing. | No backend touches user files (N6). |
| FR-W5 | Full DAM (catalogs, keyword search). | N4. |

---

## 7. Non-functional requirements

### 7.1 Privacy

| ID | Requirement |
| --- | --- |
| NFR-P1 | No user file content is uploaded or transmitted at any time. |
| NFR-P2 | No telemetry, analytics, or tracking; no accounts. |
| NFR-P3 | The project database is stored **inside the user's own folder**, never on a server. |
| NFR-P4 | The operation log persists no file handles and no image data — only serializable descriptors. |

### 7.2 Security

Grounded in [SECURITY.md](SECURITY.md); nginx sets these via `add_header ... always`
in the `Dockerfile` config (verified live).

| ID | Requirement |
| --- | --- |
| NFR-S1 | Strict CSP: `script-src 'self' 'wasm-unsafe-eval'` (no `unsafe-inline`/`unsafe-eval` for scripts); `object-src 'none'`; `frame-ancestors 'none'`; `base-uri 'self'`; `img-src 'self' blob: data:`; `worker-src 'self' blob:`; `connect-src 'self' blob: data:` plus only the loopback MCP bridge `ws://127.0.0.1:41174` and `ws://localhost:41174`; `upgrade-insecure-requests`. |
| NFR-S2 | Cross-origin isolation: COOP `same-origin` + COEP `require-corp` + CORP `same-origin`. |
| NFR-S3 | Full header set: HSTS (`max-age=63072000; includeSubDomains; preload`), `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, restrictive `Permissions-Policy`. |
| NFR-S4 | DB load path hardened against prototype pollution and unbounded memory (`sanitizeState`/`safeRecord`, null-prototype objects, bounded collection sizes). |
| NFR-S5 | Folder-name validation (`validateFolderName`) as defense-in-depth over the API's own path-segment rejection. |
| NFR-S6 | Dependencies audited: `bun audit` reports no known vulnerabilities for both the full tree and `--prod`; SVGs rendered via `<img src=blob:>`; React auto-escaping throughout. |

### 7.3 Performance

| ID | Requirement |
| --- | --- |
| NFR-Perf1 | Metadata is read **header-only** (first 2MB for images) and lazily, so opening a large folder does not read every file in full up front. |
| NFR-Perf2 | RAW previews prefer the embedded JPEG (fast) and re-encode to a bounded JPEG (≤ 2048px) so the cache stays small. |
| NFR-Perf3 | Full LibRaw sensor decode is **skipped for files > 80MB** and guarded by a 20s timeout with worker termination to bound CPU/memory. |
| NFR-Perf4 | Blob URLs are created on load and **revoked** on reload/unmount to avoid memory leaks. |
| NFR-Perf5 | DB writes are serialized through one promise chain to prevent lost updates under rapid input. |
| NFR-Perf6 | Metadata and decoded previews are cached in memory and (metadata) in the DB to avoid recomputation. |
| NFR-Perf7 | Photos around the one in view are prepared ahead in the direction of travel (the window `[current, +1, −1, +2, +3]`, one ahead only for photos of 12 MP or more); RAW embedded previews are decoded off the main thread in a small worker pool. Measured at a sorting pace (see [PERFORMANCE_REPORT_2026-12.md](PERFORMANCE_REPORT_2026-12.md)): RAW time-to-show median 304 → 50 ms on the desktop and 1,385 → 650 ms on the phone. |
| NFR-Perf8 | Memory is let go outside the window: preview URLs outside it are revoked (live object URLs over 500 steps fell from 400 to 28) and RAW previews more than 12 places away are dropped. |

### 7.4 Browser compatibility

| ID | Requirement |
| --- | --- |
| NFR-B1 | Requires a Chromium-based browser (Chrome/Edge/Opera) that implements the File System Access API. |
| NFR-B2 | Firefox and Safari are not supported (API unavailable); the app should communicate this rather than fail obscurely. |
| NFR-B3 | Chromium shows no HEIC/HEIF, TIFF or JPEG 2000 in `<img>`; NATA makes their previews on the device. |

### 7.5 Accessibility

| ID | Requirement |
| --- | --- |
| NFR-A1 | The entire workflow is operable by keyboard. |
| NFR-A2 | Navigation and folder-action buttons carry `aria-label`s; theme and language are labelled radio groups in Settings. |
| NFR-A3 | A two-tone focus-visible ring (`--focus-inner`/`--focus-outer` tokens) is present on every focusable element. |
| NFR-A4 | Keyboard shortcuts are ignored while typing in inputs to avoid conflicts. |
| NFR-A5 | Touch targets of the colour picker are 44 px on coarse pointers; every flag, star and label has a name (tooltip and accessible name) and the recent-log icons have accessible names; "Reduce motion" is a setting. |

### 7.6 Reliability & data safety

| ID | Requirement |
| --- | --- |
| NFR-R1 | Copies/moves never silently overwrite (collision-safe suffixing). |
| NFR-R2 | Every sort is reversible via undo (stack ≤ 20). |
| NFR-R3 | A corrupt/incompatible database is reset with a visible warning, not a crash. |
| NFR-R4 | DB writes are atomic-ish (`createWritable → write → close`). |
| NFR-R5 | RAW decoder hangs are contained (upstream worker-hang patch, timeout, all-white-output check, worker termination). |
| NFR-R6 | A React error boundary contains render failures. |

### 7.7 Offline & installability

| ID | Requirement |
| --- | --- |
| NFR-O1 | Installable PWA (standalone display; 192/512 and maskable icons; theme/background `#1C1C1C`). |
| NFR-O2 | Workbox precaches JS/CSS/HTML/WASM etc. (about 8.6 MB; `maximumFileSizeToCacheInBytes` 10MB which covers the video engine of 3.3MB); update strategy `prompt`: a new service worker waits until the user accepts it in the update bar. |
| NFR-O3 | The service worker is registered by `registerPwa()` (called from `main.tsx`; no inline script) to keep the strict CSP intact. |

### 7.8 Deployment & operability

Grounded in [DEPLOYMENT.md](DEPLOYMENT.md).

| ID | Requirement |
| --- | --- |
| NFR-D1 | The app deploys as a **single container** via `docker compose` — **no separate reverse proxy** in the stack; the only deploy files are `Dockerfile` and `docker-compose.yml`. The same compose file also holds developer-only services under the `development` profile (see §7.9); a plain `up` never starts them. |
| NFR-D2 | The runtime is unprivileged nginx (`nginxinc/nginx-unprivileged:alpine`) with its config embedded in the `Dockerfile`, running non-root, `EXPOSE 8080`, with a `/healthz` healthcheck. The build stage is `oven/bun:1.5.0-alpine` (no Node image). |
| NFR-D3 | Container hardening: read-only root FS + tmpfs `/tmp`, `no-new-privileges`, `cap_drop ALL`, CPU/memory limits (1 CPU / 128 MB), log rotation, `restart: unless-stopped`. |
| NFR-D4 | For public HTTPS, TLS is terminated at the platform edge and forwarded to the container; HSTS is always sent and honoured by browsers over HTTPS. |

### 7.9 Developer tooling (not part of the product)

| ID | Requirement |
| --- | --- |
| NFR-T1 | A local SonarQube (with its scanner and MCP server) runs in Docker under the compose `development` profile, driven by `bun run sonar:setup`, `bun run sonar` and `bun run sonar:export`; its credentials stay in a git-ignored environment file. It is for developers only: `sonarqube/` is in `.dockerignore` and only `dist` reaches the runtime image, so nothing from it ships to users. |
| NFR-T2 | Structure and quality are guarded by `bun run check` (oxlint, type check, architecture, structure, contrast, tokens and test guards) and `bun run check:coverage`. |

---

## 8. Success metrics & KPIs

Because the product collects **no telemetry** by design (NFR-P2), quantitative
KPIs are measured through **opt-in usability studies, benchmarks, and community
signals**, not silent in-app tracking. Metrics below are the definitions of
success; instrumentation is deliberately external.

### 8.1 Effectiveness / speed

| KPI | Definition | Target |
| --- | --- | --- |
| Time-to-first-sort | From opening a folder to filing the first file. | ≤ 15 s for a returning user. |
| Median sort cadence | Files filed per minute during a triage session. | ≥ 20 files/min via keyboard. |
| Keystrokes per sort | Actions to file one item. | 1 (single number key). |

### 8.2 Reliability / data safety

| KPI | Definition | Target |
| --- | --- | --- |
| Silent-overwrite incidents | Files destroyed by a same-name write. | **0** (guaranteed by design). |
| Data-loss incidents | Files lost during Cut/undo. | **0**. |
| Undo success rate | Sorts that reverse cleanly. | 100% within the 20-entry window. |
| RAW-decode hang rate | Sessions where a decode locks the UI. | ~0 (bounded by timeout + worker kill). |
| DB corruption recovery | Corrupt DBs handled without crash. | 100% (reset + warning). |

### 8.3 Compatibility / coverage

| KPI | Definition | Target |
| --- | --- | --- |
| Format preview coverage | Share of listed files that preview. | High across standard/RAW/HEIC/TIFF/video; files nothing on the device decodes stay sortable. |
| Supported-browser success | Successful folder-open on Chromium browsers. | 100% where the API is present. |

### 8.4 Security posture

| KPI | Definition | Target |
| --- | --- | --- |
| Known vulnerabilities | `bun audit` (full and `--prod`). | **0** ("No known vulnerabilities found"). |
| Header/CSP conformance | Live headers match [SECURITY.md](SECURITY.md). | 100%. |
| Network egress of user data | Bytes of user media sent off-device. | **0**. |

### 8.5 Adoption / satisfaction (community signals)

| KPI | Definition | Target |
| --- | --- | --- |
| PWA install rate | Share of repeat users who install. | Trending up. |
| Task-completion rate | Users who reach "all sorted" for a folder. | ≥ 90% in usability tests. |
| Qualitative satisfaction | SUS / interview sentiment. | Positive; "fast" and "private" as top themes. |

---

## 9. Release scope & milestones

The following maps shipped scope to the [CHANGELOG](../CHANGELOG.md). Version
1.0 predates the recorded changelog entries and is described as the inferred
initial baseline. Releases after 2.0.1 are listed in the table at the end of §9.1;
the CHANGELOG holds the detail.

```mermaid
timeline
    title NATA release history
    1.0.0 (initial) : Client-side sorting via File System Access API : Image preview : Copy/Cut into folders : Number-key shortcuts
    1.1.0 (2025-05) : Video preview + video metadata (mediainfo.js) : Migrated to shadcn/Radix (later replaced by in-house primitives and Base UI) : Zustand status store : DB not reset on reload
    2.0.0 (2026-06-14) : Chronological ordering : Undo + jump-to-unsorted + all-sorted : Installable PWA / offline : Lazy cached metadata : Collision-safe writes : CSP + security headers : Docker : Error boundary : DB schema 2.0 (breaking)
    2.0.1 (2026-06-14) : RAW worker-hang fix (20s timeout + terminate) : Truncated Sony ARW preview fix : thumbnailData() fallback : bounded preview re-encode : libraw-wasm ^1.4.0
    2.1.0 – 2.11.0 (2026-07 to 2026-12) : Grid view, filmstrip, zoom : Bilingual UI, custom shortcuts, router : Shared catalog, filter menu, MCP server : Headless engine in src/core
```

### 9.1 Milestone detail

#### v1.0 — Initial baseline (inferred; pre-changelog)

- **Theme:** Core local-first sorting.
- **Scope:** Open a local folder, preview images, and copy/move files into sort
  sub-folders with number-key shortcuts — all client-side.
- **Note:** Not itemized in `CHANGELOG.md`; represents the founding capability
  set that subsequent versions extended.

#### v1.1.0 — Video & component foundation (2025-05)

- **Added:** Video preview and video metadata via mediainfo.js.
- **Changed:** Migration to shadcn/Radix UI components and a Zustand status store.
- **Fixed:** Database no longer reset when reloading the project folder.

#### v2.0.0 — Chronology, safety, PWA (2026-06-14) — *breaking*

- **Breaking:** Database schema bumped to `2.0`; existing
  `nata-sort-db.json` files are reset on first open.
- **Added:** Chronological ordering by capture date; undo (`Ctrl/Cmd+Z`);
  jump-to-next-unsorted (`U`); "all sorted" state; installable PWA with offline
  support; lazy, cached metadata; automatic image-preview retry;
  filename-collision handling; security headers + CSP + URL normalization;
  Docker support; React error boundary.
- **Changed:** Sort mappings keyed by **file name** (not array index); operation
  log fully serializable and atomic DB writes; RAW preview uses the largest
  embedded JPEG with libraw fallback; broader metadata extraction and robust date
  parsing; responsive metadata panel and full-folder mobile bar.
- **Fixed:** Sort-state desync after cut+reload; stale handles and invalid
  source-delete on cut; infinite RAW retry and unrevoked object URLs; shortcuts
  firing while typing; first-photo-unsortable on mobile; `formatDate` edge cases;
  status-toast race; `removeFolder` on non-empty folders; duplicate/invalid
  folder names; camera make/model duplication; broken HEIC/favicon references.

#### v2.0.1 — RAW pipeline hardening (2026-06-14)

- **Fixed:** RAW preview no longer hangs on libraw worker errors ("n is not a
  function"); truncated/broken Sony ARW embedded JPEGs now extracted correctly.
- **Changed:** Patched libraw-wasm worker (reject on error) + 20s timeout +
  worker termination after each decode; `thumbnailData()` fallback for RAW
  without an embedded JPEG; previews re-encoded to a bounded JPEG; libraw-wasm
  bumped to `^1.4.0`.

#### 2.1.0 – 2.10.0 — Later releases (summary; see the [CHANGELOG](../CHANGELOG.md))

| Release | Theme |
| --- | --- |
| 2.1.0 (2026-07-14) | Security audit; filmstrip, grid view, zoom and pan; user zoom restored. |
| 2.3.0 (2026-07-19) | Rebrand to NATA; English and Indonesian UI; customizable folder shortcuts; React Router. |
| 2.7.0 (2026-10-24) | Visible updates (a Reload / Later bar; the "Later" button was removed afterwards), install from Settings, install-dialog screenshots. |
| 2.8.0 (2026-11-29) | Suite release: shared catalog (rating, label, flag), folder collections, filter bar (now the top bar's filter menu), MCP server, project URLs. |
| 2.8.1 – 2.10.0 (2026-12) | License files, contributor guide, settings and MCP-setup polish, rename project. |
| 2.11.0 (2026-12-20) | `bun` toolchain (`bun test`, `bun check`, `bun fmt`), headless engine in `src/core`, every line covered by a test; custom colours for folders and labels; the top bar's Filter button (with a dot) and filter menu (Reset inside, no count on the page; folder filter); start screen and project as two pages (`/` and `/project/:projectId?`); phone single view (marks over the photo, filmstrip toggle, one-tap folder row, pull-down sheets); update bar with Reload only; a preparation window for the photos around the current one and faster, upright RAW previews; shorter recent-log rows and shortcut legend; MCP described for any AI agent; SonarQube dev tooling (developer-only). |
| 2.11.1 (2026-12-20) | Toolchain: bun 1.5.0 and TypeScript 7.1 (`package.json`, build stage of the `Dockerfile`). No change to the app. |
| 2.12.0 (2026-12-24) | NATA's own decoding engines (RAW, JPEG 2000, JPEG XL, GoPro RAW, video in free codecs); previews for HEIC and TIFF; a player for video the browser does not open; video thumbnails and details; more formats; a note about files that are not shown. |

#### Post-2.0.1 — Security & deployment hardening (reflected in this doc set)

Not a numbered app-feature release, but a material posture change captured in
[SECURITY.md](SECURITY.md) and [DEPLOYMENT.md](DEPLOYMENT.md):

- **nginx removed**; app now serves from a single hardened Node/Express
  container. *(Superseded: nginx is back, configured in the `Dockerfile`; see
  [CHANGELOG.md](../CHANGELOG.md).)*
- exifreader bumped `^4.38.1 → ^4.41.0` (patches DoS advisories in untrusted
  image parsing); `shadcn` CLI moved to devDependencies; transitive dev/build
  advisories pinned via `overrides` (then `pnpm.overrides`; now `package.json` `overrides` under bun); DB load path hardened
  (`sanitizeState`/`safeRecord`); folder-name validation added.

### 9.2 Forward-looking view (indicative, not committed)

| Horizon | Candidate theme | Draws from |
| --- | --- | --- |
| Near | Redo, export of a sort report. | FR-C1, FR-C7 |
| Later | Optional recursive scan (behind a toggle); lightweight tags or keywords. | FR-C5, FR-C6 |

Any future work must preserve the non-negotiable pillars: **no uploads, no
telemetry, local-first** (G1, N1, N6).

---

## 10. Assumptions, dependencies & risks

### 10.1 Assumptions

| # | Assumption |
| --- | --- |
| A1 | Users run a Chromium-based browser that supports the File System Access API. |
| A2 | Users are willing to grant read/write access to a local folder. |
| A3 | Media of interest lives at the **top level** of the chosen folder (recursion is out of scope, N3). |
| A4 | Capture dates in EXIF/video metadata are the desired sort order; `lastModified` is an acceptable fallback. |
| A5 | Users prefer keyboard-driven speed and single-file review over batch operations. |
| A6 | Publicly hosted deployments terminate TLS at the platform edge (DEPLOYMENT). |

### 10.2 Dependencies

| Type | Dependency | Role | Risk if it changes |
| --- | --- | --- | --- |
| Platform API | File System Access API | The entire local-file capability. | Removal/regression would break the core; no fallback (N5). |
| Library | LibRaw, FFmpeg, hayro-jpeg2000, jxl-rs, GoPro VC-5 (NATA's builds, `scripts/engines`) | RAW, video, JPEG 2000, JPEG XL, GoPro RAW. | Rebuilt and updated by us; LibRaw and FFmpeg are LGPL; WASM size (about 8.6 MB precache). |
| Library | `geotiff` | TIFF previews. | JavaScript; a few rare layouts are not read. |
| Library | ExifReader (^4.56.0) | Image EXIF parsing of untrusted files. | Security-sensitive; kept ≥ patched (4.39.0); `bun audit` clean. |
| Framework | React 19.3, React Router 8, Vite 8 (rolldown), Tailwind v4, Base UI (`@base-ui/react`) primitives with in-house components, Zustand, i18next, TanStack Virtual (grid and filmstrip) | App shell & UI. | Major upgrades may require rework. |
| Runtime | nginx (`nginxinc/nginx-unprivileged:alpine`) | Static server & headers. | Header/CSP regressions would weaken posture. |
| Build/tooling | bun 1.5.0+ (package manager, `bun test` with happy-dom, `bun check`, `bun fmt`; build stage `oven/bun:1.5.0-alpine`, no Node) (`bun.lock`), oxlint, vite-plugin-pwa (Workbox) | Build, test & PWA. | Toolchain drift; keep lockfile audited. |
| Library | `ws` (the one runtime dependency of the packed MCP server `dist/mcp`; Node 24+ to run it) | AI-agent (MCP) bridge. | Opt-in feature only; the web app does not use it. |

### 10.3 Risks & mitigations

| # | Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- | --- |
| R1 | Chromium-only reach limits the addressable audience. | High | Medium | Clear messaging; desktop-first positioning; API is trending toward broader support. |
| R2 | Data loss during Cut/undo damages trust. | Low | High | Collision-safe writes, native `move()` with copy-then-delete fallback, 20-entry undo, atomic-ish DB writes. |
| R3 | RAW decoder hangs/crashes freeze the UI. | Medium | High | Upstream worker-hang patch, 20s timeout, all-white check, worker termination, 80MB skip. |
| R4 | Corrupt/incompatible DB breaks a returning session. | Low | Medium | Version check + reset with visible warning; `sanitizeState` hardening. |
| R5 | Untrusted-image parsing DoS (exifreader advisories). | Medium | High | Bumped (now ^4.56.0); header-only reads; bounded collections. |
| R6 | A video or HEIC file in a codec the device cannot decode, or a large video decoded in software. | Medium | Low | File is sortable and the codec is named; the player drops pictures to keep up. |
| R7 | Large libraries strain memory (blob URLs, caches). | Medium | Medium | Lazy metadata, bounded preview re-encode, blob-URL revocation, bounded caches. |
| R8 | Misconfigured HTTPS/edge weakens HSTS. | Low | Medium | TLS-at-edge guidance; hardened container defaults. |
| R9 | A HEIC, TIFF or JPEG 2000 file beyond the decoder limits has no preview. | Low | Low | File is sortable and shows "Preview unavailable". |

---

## 11. Out of scope & future ideas

### 11.1 Explicitly out of scope (current product)

- **Cloud, accounts, sharing, sync** — contradicts the privacy pillar (N1/FR-W1).
- **Editing/RAW development** — NATA files; it does not modify pixels
  (N2/FR-W2).
- **Recursive / whole-library indexing** — top-level scan only (N3/FR-W5).
- **Firefox/Safari support** — File System Access API is Chromium-only
  (N5/FR-W3).
- **Server-side media processing** — the server ships static assets only
  (N6/FR-W4).
- **Full DAM features** (keywords, tags, search, import catalogs) — N4. Rating, colour label, and pick/reject flag are in scope (2.8.0).

### 11.2 Future ideas (unprioritized backlog)

- **Redo** to complement undo; extend the reversible-history window.
- **Lightweight tags or keywords** (without becoming a full DAM; ratings, labels, and flags already exist).
- **Optional recursive scan** behind an explicit toggle.
- **Export/import** of the project database and a human-readable sort report.
- **Additional accessibility** enhancements (screen-reader flows, high-contrast
  themes) and localization beyond the current English and Indonesian UI.
- **Follow-the-system theme** (today the choice is light or dark, default dark).

Everything above remains subordinate to the invariant pillars: **no uploads, no
telemetry, local-first, hardened by default**.

---

## 12. Appendix — glossary & references

### 12.1 Glossary

| Term | Meaning |
| --- | --- |
| **File System Access API** | Browser API (`window.showDirectoryPicker`) enabling read/write to user-selected local folders; Chromium-only. |
| **Copy mode** | Sorting duplicates the file into the target folder; the original stays. **Default.** |
| **Cut mode** | Sorting moves the file into the target folder (native `handle.move()` or copy-then-delete). |
| **Sort folder** | A destination sub-folder (created inside the opened folder) with a color and an optional shortcut (`1`–`9` by default for the first nine; rebindable). |
| **Project database** | `.nata-sort-db.json` written inside the opened folder; holds folders, per-file mapping, mode, `currentIndex`, operation log, metadata cache, stats. Schema `2.0`. |
| **Embedded preview** | The JPEG a camera stores inside a RAW file; extracted for fast, sharp previews. |
| **PWA** | Progressive Web App; installable with an offline-capable service worker. |
| **Shared catalog** | `.creative-suite.json` in the opened folder: rating, colour label, flag, and sort-folder collections that NATA, RONA, and KALA share. |
| **MCP** | Model Context Protocol: lets an AI agent drive the open NATA tab through a local server (`dist/mcp`, opt-in). |
| **Cross-origin isolation** | COOP + COEP + CORP configuration enabling powerful, isolated web-platform features. |

### 12.2 Reference documents

- [README.md](../README.md) — project overview and quick start.
- [CHANGELOG.md](../CHANGELOG.md) — release history.
- [ARCHITECTURE.md](ARCHITECTURE.md) — source map and control flow.
- [SECURITY.md](SECURITY.md) — security posture and audit results.
- [DEPLOYMENT.md](DEPLOYMENT.md) — container, server, and hosting.

### 12.3 Key source references

- Session engine (state, actions, undo): [src/core/session/services/session.service.ts](../src/core/session/services/session.service.ts) · React binding: [src/app/binding/useSessionFacade.ts](../src/app/binding/useSessionFacade.ts)
- App shell and routes: [src/app/App.tsx](../src/app/App.tsx) · Entry: [src/app/main.tsx](../src/app/main.tsx)
- Persistence: [src/core/db/stores/project-db.store.ts](../src/core/db/stores/project-db.store.ts)
- Shared catalog: [src/core/catalog/services/catalog.service.ts](../src/core/catalog/services/catalog.service.ts)
- File operations (copy, move, unique names): [src/core/files/services/file-ops.service.ts](../src/core/files/services/file-ops.service.ts)
- Metadata: [src/core/media/services/metadata.service.ts](../src/core/media/services/metadata.service.ts)
- RAW decode: [src/app/platform/raw-decoder.ts](../src/app/platform/raw-decoder.ts)
- Format registry: [src/core/media/helpers/file-formats.helpers.ts](../src/core/media/helpers/file-formats.helpers.ts)
- Name safety: [src/core/folders/helpers/folder-name.helpers.ts](../src/core/folders/helpers/folder-name.helpers.ts)
- Types: [src/core/project/types/project.types.ts](../src/core/project/types/project.types.ts)
- MCP server: [mcp/server.ts](../mcp/server.ts)
- Static server config: [Dockerfile](../Dockerfile)
