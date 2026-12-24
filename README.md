<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/svg/nata-horizontal-reversed.svg">
    <img src="docs/brand/svg/nata-horizontal-color.svg" alt="NATA" width="320">
  </picture>
</h1>

**A fast photo & video sorter. In your browser. Nothing leaves your device.**

Open a local folder, preview each file, and copy or move it into sort folders with single-key shortcuts. 100% client-side: no uploads, no cloud, no account.

`v2.12.0` · `React 19` · `TypeScript 7` · `Vite 8` · `Tailwind CSS 4` · `Zustand 5` · `File System Access API` · `WebAssembly` · `PWA`

</div>

---

## Welcome

NATA runs entirely in the browser, on desktop, tablet and phone. It scans the top level of a folder you pick, shows photos (including RAW) and videos in capture order, and sorts them into sub-folders with the keys `1`–`9` or a tap. Copy is the default, nothing is overwritten, and every sort can be undone. Ratings, labels and flags go into a small shared catalog that RONA and KALA read too.

> Requires a Chromium-based browser (Chrome / Edge / Opera). The File System Access API is not available in Firefox or Safari.

### If you're here to…

- **use it:** run it locally ([Getting started](#getting-started)), or install the deployed PWA from the browser's _Install_ / _Add to Home Screen_. It works offline after the first load.
- **understand it:** read [Architecture](#architecture) and the [docs](#documentation).
- **contribute:** start with [CONTRIBUTING.md](CONTRIBUTING.md): structure, how to add a feature, testing, and the real pitfalls.

---

## Features

- **Open a local folder** (button or drag-and-drop) and scan top-level images &
  videos — nothing leaves your machine. Recent projects are listed on the start
  screen (rename one there; the folder keeps its name), and an open project has its own URL (`/project/<id>`), so a refresh
  reopens it.
- **Chronological order** — files are sorted by capture date/time (EXIF / video
  metadata), falling back to the file's modified date.
- **Sort with shortcuts** — keys `1`–`9` assign the current file to a folder.
  Click a folder's badge and press any key to rebind it (the keys of the fixed actions (arrows, `Space`,
  `U`, `P`, `X`, `?`, `Esc`, `Enter`, `Tab`) and keys used by another folder are refused).
- **English & Indonesian UI** — pick the language in **Settings > Appearance**;
  the choice is remembered on the device. Strings live in a `locales/{en,id}.json`
  next to the code that uses them.
- **Copy or Cut mode** — duplicate into the target folder, or move it there.
- **Filmstrip & grid view** — a thumbnail strip under the viewer and a
  toggleable responsive grid (with thumbnails), both showing sort status.
- **Zoom & pan** — a desktop hover **loupe** magnifier, plus pinch-to-zoom /
  drag-to-pan and double-tap (or double-click) to toggle between 1× and 2×, for pixel-peeping.
- **Multi-select + batch sort** — select many photos (the selection mark on a thumbnail,
  `Shift`+click range in the grid and the filmstrip, `Ctrl/Cmd+A`) and sort them all into a folder at once — via the
  folder button or its number shortcut; a batch is a single undo.
- **Undo** the last action (`Ctrl/Cmd+Z`), covering single and batch sorts.
- **Jump to next unsorted** (`U`) to skip already-sorted files, plus an
  "all sorted" completion state.
- **Wide format support** — JPEG/PNG/WebP/AVIF/GIF/BMP, JPEG XL (Chrome and Edge
  155+), SVG, ICO, HEIC/HEIF, TIFF, JPEG 2000, RAW (Canon, Nikon, Sony, Fuji,
  Panasonic, Olympus, Pentax, GoPro, DNG, …) and video (MP4, MOV, MKV, WebM, AVI, WMV, MPEG, MTS, MXF, …).
- **Previews made on your device** — RAW shows its largest embedded JPEG (sharp
  & fast), with LibRaw as fallback; HEIC, TIFF, JPEG 2000 and (where the browser cannot) JPEG XL previews are made
  in background workers; a video's thumbnail is one of its frames. The decoders are NATA's own builds of
  open-source libraries ([`scripts/engines/`](scripts/engines)).
- **Video playback** — the browser plays what it can. Other containers (AVI, WMV, FLV, MPEG, transport streams, MXF,
  …) play in NATA's own player with seek, frame step, sound and full screen. NATA ships decoders for free codecs only:
  H.264, HEVC, AAC and other codecs that need a patent license are decoded by your device, or the viewer says it cannot.
  NATA does not convert files.
- **Metadata panel** — EXIF for images (camera, lens, ISO, shutter, aperture,
  date) and the file's headers for video (duration, size, frame rate, codecs, bitrate, date, camera). Metadata
  is extracted lazily on demand and cached.
- **Auto-persisted project state** — folders, sort mappings, mode, and the
  recent operation log are saved to `.nata-sort-db.json` inside the chosen
  folder and restored on the next visit (see [How state is stored](#how-state-is-stored)).
- **Shared catalog** — ratings, labels and flags live in `.creative-suite.json`, which RONA and KALA read
  too. Each sort folder is a collection there (its members are the files in the folder), so RONA shows
  "photos in folder X". When another app renamed, deleted or changed such a collection, NATA shows the
  changes on open and applies them to the folders on disk once confirmed (closing the dialog closes the
  project); a copy is deleted only when its identical original is at the root. NATA follows the other
  apps while it is open: when the window comes back it reads the catalog again, updates the marks and
  shows "Catalog updated by RONA". A damaged catalog shows a banner with one action, "Restore from
  backup" (a valid `.creative-suite.json.bak`) or "Start a new catalog"; the damaged file is first copied
  to `.creative-suite.corrupt-<time>.json`, never deleted. A catalog from a newer version is only read,
  and keys NATA does not know are kept when it writes. The catalog is `schemaVersion` 2: a v1 file is still
  read and rewritten as v2, and a build that only knows v1 opens a v2 catalog read-only.
- **Folder and label colours** — a folder gets one of seven preset colours or a custom one; a photo's colour
  label is one of five presets, or a custom colour. The custom cell (a rainbow ring) opens a colour picker with
  a saturation/brightness area, a hue slider, a hex field (`#rgb` or `#rrggbb`, with or without `#`) and, where
  the browser has `EyeDropper`, an eyedropper. The colour is saved when you release the pointer, press Enter or
  pick with the eyedropper; Escape closes the picker and keeps what was saved. A custom folder colour is stored
  as `#rrggbb` in `.nata-sort-db.json`, a custom label as `#rrggbb` in the catalog.
- **Filter** — the Filter button in the top bar (with a project open, in the grid and the single view alike) opens a
  menu: minimum rating, flag (picked, no flag, rejected), colour labels (several; the "Custom" chip matches any
  custom colour), Unsorted, and one chip per sort folder (photos sorted into any chosen folder; choosing a folder turns
  Unsorted off). The button wears a dot while a filter is on, and the menu has Reset beside its title. Filters only
  narrow the view: arrows, folder shortcuts, `U` and
  the selection follow the photos in view, and a photo you just marked stays until you move on. The
  filter is kept per project on this device, not in the catalog.
- **Phones** — folders open with the system folder picker (Chrome on Android); a handle whose `move()`
  fails falls back to copy-then-delete. NATA has no browser-storage (OPFS) project mode, so the shared
  catalog lives in the folder you pick.
- **Filename-collision safe** — copies/moves never silently overwrite; a
  `_1`, `_2`, … suffix is added when a name already exists.
- **Installable PWA** — install to your desktop/home screen and keep working
  offline thanks to a precaching service worker. New versions wait until you
  press **Reload**, so an open project is never swapped out from under you.
- **Responsive** — three panels (folders, viewer, details) from 1080 px, the
  details panel floating in from the right between 720 and 1079 px, and a phone
  layout with a sort sheet and swipe navigation below 720 px.
- **Settings** — the gear opens on About, Appearance (light/dark theme, language,
  accent colour, reduce animations, and on a computer shortcut hints), Shortcuts and MCP (both on a computer
  only: 720 px and up, with a mouse or trackpad) and Changelog; the Help button
  (?) opens it on Shortcuts (below 1080 px with a project open it is a menu with Show/Hide details, and on a phone
  it is the Show/Hide details button). About has the Suite workflow dialog and the install hint, and About and the
  start screen link to the GitHub repository.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `1`–`9` | Sort into folder 1–9 (the default keys; click a folder's badge to rebind) |
| `Ctrl/Cmd + Z` | Undo last action |
| `U` | Jump to next unsorted photo |
| `Shift + 1`–`5` / `Shift + 0` | Rate 1–5 (again clears) / clear rating |
| `Shift + 6`–`9` | Colour label red, yellow, green, blue (purple in the info panel menu) |
| `P` / `X` | Mark picked / rejected (again clears) |
| `←` / `→` | Previous / next photo |
| `Space` | Next photo |
| `Ctrl/Cmd + A` | Select or deselect all (grid view) |
| `Shift + Click` | Select a range (grid view and filmstrip) |
| `Esc` | Clear the selection; close the floating details panel |
| `?` | Open the shortcut guide |
| `Ctrl/Cmd + ,` | Open Settings |

(Shortcuts are ignored while typing in a text field. The same list is in
**Settings > Shortcuts**.)

## Suite workflow

NATA is the first of three apps that share one project folder (**Settings > About > Suite workflow** shows this in the app). Ratings, labels, flags and collections travel with the folder.

1. **NATA, Sort** (you are here): open the shoot folder and sort photos and videos into folders; rate, label and flag them.
2. **RONA, Edit**: open the same folder; every photo and NATA's folders are already there. Edit and export next to the originals.
3. **KALA, Video**: open the same folder; folders become bins with their marks. Build the timeline and export.
4. **AI agent (optional)**: let an AI agent sort, edit and export through Settings > MCP on a computer.

## Using with an AI agent (MCP)

NATA ships an [MCP](https://modelcontextprotocol.io) server, so any AI agent that supports MCP can sort for you: list
photos, mark them, make sorting folders, copy or move photos, and undo. It runs on your computer only, and the **Settings > MCP** tab appears only on a computer (a mouse or trackpad). Nothing is uploaded.
It needs Node 24 on that computer.

1. Open NATA, go to **Settings > MCP**, open your agent's section under **Connect an AI agent** and press its
   **Copy config for …** button, then paste it into your agent's MCP config. The config is generated from the app's own address and runs
   `npx -y <app address>/mcp`, a small launcher that fetches the latest server on each start, so nothing needs
   installing (the package's one dependency is `ws`; npx installs it). This `mcpServers` form works as is in most agents (for example Claude Code in `.mcp.json`, Claude
   Desktop, Cursor, Windsurf and Gemini CLI):

   ```json
   {
     "mcpServers": {
       "nata": { "command": "npx", "args": ["-y", "https://<app address>/mcp"] }
     }
   }
   ```

   Some agents use another format. Settings > MCP groups the agents by config format (the `mcpServers` group open
   first), with where each agent reads it and a copy button per format:

   <details>
   <summary>VS Code (<code>.vscode/mcp.json</code>)</summary>

   ```json
   {
     "servers": {
       "nata": { "type": "stdio", "command": "npx", "args": ["-y", "https://<app address>/mcp"] }
     }
   }
   ```

   </details>

   <details>
   <summary>Codex CLI (<code>~/.codex/config.toml</code>)</summary>

   ```toml
   [mcp_servers.nata]
   command = "npx"
   args = ["-y", "https://<app address>/mcp"]
   ```

   </details>

   When you change the port in Settings > MCP, the copied config adds `NATA_MCP_PORT` (`"env": { "NATA_MCP_PORT":
   "…" }` in JSON, `env = { NATA_MCP_PORT = "…" }` in TOML); copy it again after changing the port.
2. Turn on **Allow AI agents to control NATA** and open a project. The status goes from **Waiting for an AI agent**
   to **Connected** (**Another tab is connected** means another NATA tab already holds the connection).
3. Ask the agent, for example: *"Sort every photo rated 4 or more into a folder called Picks"* or *"Separate rejected
   photos"*.

<details>
<summary>In development, or from a clone without the launcher</summary>

`bun run build` makes the package as `dist/mcp` and `bun run dev` serves it at `/mcp` too (for example
`npx -y http://localhost:5174/mcp`; run the dev server on port 5174, see [Getting started](#getting-started)). From a
clone you can also run the server directly, after `bun install` (shown in the `mcpServers` form; use your agent's
format):

```json
{
  "mcpServers": {
    "nata": { "command": "node", "args": ["nata-sort/mcp/server.ts"] }
  }
}
```

Node 24 runs the TypeScript file directly. `bun run mcp` does the same from this folder.

</details>

What it does through the open tab is the same as the buttons and shortcuts: the screen updates and **Undo** works. It
asks you to confirm (a prompt in your agent) before it moves photos (Cut), switches to Cut mode, deletes a sort folder, or
sorts more than 20 photos at once. Copy of up to 20 photos, marks and new folders need no confirmation. If your agent cannot ask (it does
not support MCP elicitation), those actions are refused; everything else still works. Every call is logged in `.nata-sort-mcp-log.jsonl` in the project folder (the last 1,000 lines).

Without a tab open, `get_status`, `list_folders`, `list_photos` and `set_marks` also work on a project folder on disk
(`project_path`); marks are written to the shared catalog `.creative-suite.json` with the same rules as the app.
Sorting always needs the tab.

| Setting | Default | Notes |
| --- | --- | --- |
| Port | `41174` | The server reads `NATA_MCP_PORT`; set the same number in Settings > MCP. |
| Allowed origins | `https://nata.frama.my.id`, `http://localhost:5174`, `http://127.0.0.1:5174` | `NATA_MCP_ORIGINS` (comma separated) adds more. |
| Call timeout | 120 s | `MCP_CALL_TIMEOUT_MS`; long calls report progress and keep going. |

Tools: `get_status`, `list_folders`, `list_photos`, `set_marks`, `plan_sort`, `sort_photos`, `set_move_mode`,
`create_folder`, `delete_folder`, `undo`; resource `nata://project`; prompts "Sort by rating" and "Separate rejected
photos". Details and the security model: [docs/SECURITY.md](docs/SECURITY.md).

In `set_marks`, `label` is `red`, `yellow`, `green`, `blue`, `purple`, `none` or a lowercase `#rrggbb`; the `list_photos` label filter also takes `custom` (any hex label).

When the project database `.nata-sort-db.json` is changed by something else (another program, a text editor), NATA
reloads the project in place when the window comes back and says so; if it has unsaved changes it asks you instead
(**Reload** or **Keep mine**).

## Tech stack

React 19 · TypeScript (strict) · Vite · React Router · Tailwind CSS v4 · Zustand · i18next ·
ExifReader · geotiff · own WebAssembly engines (LibRaw, FFmpeg, hayro-jpeg2000, jxl-rs, GoPro VC-5) · vite-plugin-pwa. The sorting logic is a headless engine in `src/core`
(plain TypeScript, no React or DOM; see [Architecture](#architecture)). UI primitives live in
`src/shared/components/ui`: Dialog, Tooltip, Menu, Select, Tabs, Switch, Radio and Popover are built on
[Base UI](https://base-ui.com) (`@base-ui/react`), styled to the suite guide in
[`design-system/`](design-system/README.md); the rest are small in-house components, with no Radix or
shadcn dependency. The toolchain is bun only: `bun test` (happy-dom) + React Testing Library + Playwright,
`bun check` for types, `bun fmt` for formatting. Production server: nginx, configured inside the
[`Dockerfile`](Dockerfile) (see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)).

## Getting started

Requires Node 22.23.4+ and bun 1.5.0+.

```bash
bun install
bun run dev --port 5174      # start the dev server (5174 is NATA's port in the suite and the MCP origin)
bun run build                # typecheck + production build + MCP package (dist/mcp)
bun run preview              # preview the production build
bun run check                # lint + typecheck + architecture + structure + contrast + tokens + test:guards
bun run lint                 # oxlint (JSDoc, React rules, import boundaries, nata/structure; warnings fail)
bun run format:check         # bun fmt --check
bun run typecheck            # bun check --no-script -b (4 TypeScript projects: app, node, mcp, core)
bun run check:architecture   # module boundaries on resolved paths + import cycles
bun run check:structure      # folder and file structure of src/core and src/features (see Architecture)
bun run test                 # bun test --parallel (see Testing)
bun run test:coverage        # the same tests with coverage, then `bun run check:coverage` (every area 100)
bun run test:e2e             # Playwright on a production build (builds and previews it itself)
bun run mcp                  # run the MCP server from source
```

`bun run test` runs `bun test --parallel` over `src` and `mcp`; Playwright specs run with `bun run test:e2e`.
How to propose a change: [CONTRIBUTING.md](CONTRIBUTING.md).

**Static analysis (dev only).** `bun run sonar:setup` (once) and `bun run sonar` start a local SonarQube in Docker
(Compose profile `development`, never started by a plain `docker compose up`), run the tests with coverage and scan
`src/`, `mcp/` and `scripts/`; `bun run sonar:export` writes the open issues to `sonarqube/ISSUES.md`. The project is at 0
issues. Details: [`sonarqube/README.md`](sonarqube/README.md).

## Architecture

The code has three layers. The **engine** (`src/core`) holds the sorting logic and knows no UI. The **app**
(`src/app`) connects the engine to the browser. **Features** (`src/features`) are the UI, and a feature owns its
components, routes and tests, so you can change or delete it mostly inside its own folder.

```text
src/
├── core/       # the engine: pure TypeScript, no React, DOM or translations. Outside code imports only
│   │           # its doors: @/core/<engine> (ports, project, catalog, collections, db, files, folders, recent, media, session)
│   ├── ports/  # what the engine needs from the platform: FolderPort, KeyValuePort, RecordStorePort,
│   │           # DecoderPort, Notice/CoreError, configureCore
│   ├── project/# base domain model: photo/folder/operation types, colours, the MCP audit log, save tracking
│   ├── catalog/# shared catalog (.creative-suite.json): marks, matching, tracking moved files
│   ├── collections/ # each sort folder as a collection of the shared catalog
│   ├── db/     # the project database (.nata-sort-db.json) and the reader of the other apps' databases
│   ├── files/  # file operations on handles: unique names, write, move, assign
│   ├── folders/# sort-folder name and shortcut validation
│   ├── recent/ # recent projects for the start screen
│   ├── media/  # format registry (constants/*-formats.constants.ts, lookups in helpers/) and metadata extraction
│   └── session/# createSession(): the whole sorter session (state, subscribe, actions, events)
├── app/        # the adapter and composition: providers, router + route discovery, layout, i18n setup,
│   │           # browser ports (platform/), session wiring (binding/, session/, routes/SessionLayout.tsx)
├── features/
│   ├── welcome/        # the route "/": start screen, recent projects, resume project
│   ├── project/        # the route "/project/:projectId?": the page that shows the workspace (same screen as "/")
│   ├── editor/         # the workspace once a folder is open (layout, keys, status and action bars)
│   ├── viewer/ gallery/ catalog/ folders/ inspector/   # the big photo, grid + filmstrip, marks + filter, sort folders, side panels
│   ├── mcp-bridge/     # the tab's end of the AI agent (MCP) bridge
│   ├── shortcuts-help/ settings/ suite-workflow/        # shortcut guide, Settings dialog, "Suite workflow" dialog
│   └── media/          # display formatters (size, date, duration, bitrate)
├── shared/     # business-agnostic building blocks: UI primitives, small Zustand stores, cn(), route types
└── test/       # global test setup (bunfig.toml preload) and test doubles (in-memory File System Access handles)
mcp/            # the MCP server (Node) and its tests; packaged into dist/mcp by the build
oxlint/         # custom oxlint rules (plugin.ts)
scripts/        # build and check scripts (engine recipes in engines/, architecture, structure, contrast, tokens, coverage, MCP package), bench/
design-system/  # suite guide copied by the sync script; reference only (see Documentation)
```

`createSession()` is the one place the sorter's state and actions live. `WelcomePage` (`src/features/welcome`) and `ProjectPage` (`src/features/project`) receive it as a `session`
prop from `app/routes/SessionLayout.tsx`, and the UI reads it through `app/binding/useSessionFacade.ts`. The same
engine runs outside the browser: `mcp/node-folder.ts` is a `FolderPort` over `node:fs`, so the MCP server without
a tab (`mcp/disk.ts`) writes the catalog and the audit log with the same code as the app.

Features and the engine follow the structure rules (one folder per kind, one suffixed file per topic, a barrel per
folder), checked by `bun run check:structure` and the oxlint rule `nata/structure`. A feature module has these
kind folders, only the ones it needs (`components/`, `hooks/`, `pages/`, `services/`, `helpers/`, `types/`,
`constants/`, `schemas/`, `stores/`, `contexts/`, `locales/`, `tests/`). It may also have:

- **`routes.ts`** declares the feature's pages. It is found automatically, see below.
- **`index.ts`** is the feature's public API: the only door other modules (and `src/app`) may use. A module that
  nobody imports (`project`, which has only routes) keeps an `index.ts` with no exports.
- **`README.md`** documents the feature's purpose, contract, and how to remove it safely.

### Import boundaries

| From | May import | Must not import |
| --- | --- | --- |
| `core/` | `core/`, packages | everything outside `core/`; React, `zustand` (use `zustand/vanilla`), i18next; DOM globals |
| `app/` | `core/` doors, `shared/`, feature routes (via discovery), a feature's `index.ts` | feature internals, core internals |
| `features/<name>/` | its own files (relative paths), `core/` doors, `shared/`, another feature's `index.ts` (`@/features/<other>`) | `app/`, another feature's internal files, core internals |
| `shared/` | `shared/`, `core/` doors, packages | `app/`, `features/`, core internals |

A door is `core/<engine>/index.ts`. These rules are enforced in three places:

- **`tsconfig.core.json`** has no DOM lib, so an engine file that names `document` or `window` does not
  compile.
- **oxlint** (`no-restricted-imports`, in `.oxlintrc.json`) checks alias imports and gives feedback in
  the editor. It has one rule block for `core`, `app`, `shared` and each feature.
- **`bun run check:architecture`** checks the resolved paths, so relative escapes
  like `../other-feature/...` are caught too. It also reports import cycles and
  unresolved imports. Test files may import the internals they test.

### Route discovery

`src/app/routes/feature-routes.ts` uses `import.meta.glob("/src/features/*/routes.ts", { eager: true })`.
Each `routes.ts` exports `routes: FeatureRoute[]` (see `src/shared/types/route.types.ts`):

```ts
export const routes: FeatureRoute[] = [
  {
    path: "/about",
    lazy: () => import("./pages/AboutPage").then(m => ({ Component: m.AboutPage })),
    title: "about.title", // i18n key of the document title
    nav: { label: "nav.about", order: 10 } // optional link in the main navigation (i18n key)
    // optional: screen (routes sharing it stay mounted), session: true (the page gets the open project)
  }
]
```

- **Validation:** `collectFeatureRoutes` validates every module. A missing
  `routes` export, an invalid route, or a duplicate path is logged and skipped;
  the other routes still work.
- **Lazy loading:** pages are lazy-loaded into their own chunks. Each route has
  its own error boundary, so a crash or a failed chunk download stays inside
  that route.
- **Not found:** unknown URLs show a not-found page.
- **One screen, several URLs:** routes with the same `screen` stay mounted while the URL moves between
  them (no enter animation, scroll or focus reset). The `welcome` module (`/`) and the `project` module
  (`/project/:projectId?`) share `screen: "sorter"`: an open project lives at its own URL (its id in the recent list), a refresh reopens it (or asks for
  folder access with one click when the browser dropped it), Back asks before closing it, and an unknown
  id or a bare `/project` goes to `/`.
- **Session:** a route with `session: true` gets the open project as a `session` prop; the app creates one session for all
  such routes and disposes it when the URL leaves them (`SessionLayout`), so the open project survives a move between them. Routes that share a `screen` swap in place, with no enter animation.
- **Not supported yet:** nested routes, per-route layouts, and auth guards. Add
  them to `FeatureRoute` when a feature needs them.

The glob is resolved at build time. Adding or deleting a feature changes the
routes with no registry to edit. A dev server picks this up on restart.

### Adding a feature

1. Create `src/features/<name>/` with only the folders it needs.
2. If it has pages, add `routes.ts`.
3. If other features need it, export a minimal public API from `index.ts`.
4. Put its tests in `tests/unit-test/`, `tests/integration-test/`, or `tests/e2e-test/`.
5. Add a `README.md` (copy `src/features/welcome/README.md` as a template).

### Removing a feature

Delete its folder, then run `bun run typecheck && bun run check:architecture && bun run test`.

- **Has dependents:** most features have consumers. For example `project` uses `welcome` and `editor`, and
  `src/app` imports `settings`, `welcome` and `mcp-bridge`, so deleting one of those fails at `bun check` and
  `check:architecture` with "unresolved import". It never fails silently at runtime. Each feature README
  lists its dependencies.
- **No dependents:** a feature nothing imports (and whose routes nothing links to) can be deleted with no
  other change.

## Testing

| Command | Runs |
| --- | --- |
| `bun run test` | `bun test --parallel` (happy-dom): unit + integration + mcp |
| `bun run test:unit` | `src/**/tests/unit-test/**/*.test.ts(x)` |
| `bun run test:integration` | `src/**/tests/integration-test/**/*.test.ts(x)` |
| `bun run test:mcp` | `mcp/tests/**/*.test.ts` (the MCP server) |
| `bun run test:e2e` | Playwright on a production build (`src/**/tests/e2e-test/*.spec.ts`, Chromium; `*.webkit.spec.ts` on WebKit iPhone 14) |
| `bun run test:all` | `bun run test`, then Playwright |
| `bun run test:coverage` | The same tests with coverage; `bun run check:coverage` fails if any area drops below its baseline (`scripts/coverage-baseline.json`, every area is 100) |

- **Folder picker in E2E:** Playwright can't drive the native folder picker.
  Instead, the E2E suite points `showDirectoryPicker()` at a folder in the
  browser's Origin Private File System. Those are real File System Access
  handles, so copy, move, undo, and the project database run against actual
  files.
- **Unit and integration tests** use the in-memory handles in
  `src/test/global-mocks/file-system.ts`. `bunfig.toml` preloads the shared setup in `src/test/`.
- **Where tests live:** next to the code they cover (`tests/unit-test/` and friends), in `src/core/**`, `src/app`,
  `src/features/*` and `src/shared`, plus `mcp/tests/`.

## Run with Docker

Deployment is a **single container** driven by `docker compose`. A two-stage
`Dockerfile` builds the app with bun on `oven/bun:1.5.0-alpine` (no Node
appears), then an unprivileged `nginx` runtime serves the static output. The
whole nginx config lives in the `Dockerfile` (the deploy files are
`Dockerfile` and `docker-compose.yml`, plus `firebase.json` for Firebase Hosting): strict CSP + security headers,
cross-origin isolation, SPA routing, immutable asset caching, and correct
PWA/WASM MIME types. The final image contains only nginx and the built assets —
no Node, no toolchain — and it runs as a **non-root** user.

```bash
docker compose up -d --build    # build & run → http://localhost:8080
docker compose down             # stop
```

The Compose file is hardened for production out of the box: read-only root
filesystem, `no-new-privileges`, all Linux capabilities dropped, resource
limits, log rotation, and a health check. For public HTTPS, terminate TLS at
your platform edge (Cloudflare, a load balancer, Caddy/Traefik) and forward to
the container. See [docs/SECURITY.md](docs/SECURITY.md)
for the full deployment hardening details. The Compose file also holds the SonarQube services of the `development`
profile; a plain `docker compose up` does not start them.

Or without Compose:

```bash
docker build -t nata-sort .
docker run -d -p 8080:8080 nata-sort
```

## How state is stored

Two files are written to the folder you open:

- **`.nata-sort-db.json`** (NATA only): the sort folders, the per-file sort
  mapping (keyed by file name), the move mode, the recent operation log, and a
  metadata cache. Deleting it resets the project; the app recreates it on the
  next open. A file it cannot read is first copied aside to
  `.nata-sort-db.unreadable-<time>.json`, then a fresh database is started. A
  database from a newer version is left untouched and not saved over. Older
  file names (`nata-sort-db.json`, `nata-photo-db.json`, `photo-sorter-db.json`)
  are still read.
- **`.creative-suite.json`** (shared with RONA and KALA): ratings, colour
  labels, flags and collections, with a `.creative-suite.json.bak` backup.

The recent-projects list stays in the browser (IndexedDB) on this device.

## Security

- All files are processed **locally** in the browser; nothing is uploaded and
  there is no network egress. `connect-src` allows only `'self'`, `blob:`,
  `data:`, and the local MCP bridge on `ws://127.0.0.1:41174` /
  `ws://localhost:41174` (used only when you turn it on in Settings > MCP).
- A strict **Content-Security-Policy** and a full set of security headers
  (`COOP`/`COEP`/`CORP` cross-origin isolation, `HSTS`, `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy`, …) are set by the nginx config in the
  [`Dockerfile`](Dockerfile).
- Untrusted input is defended in depth: images are parsed header-only and
  decodes are bounded/timed-out; the project database is sanitized against
  prototype pollution; folder names are strictly validated.
- The dependency tree is **audit-clean** (`bun audit` → *No known
  vulnerabilities found*), and the production image contains no npm packages
  (nginx and static files only).
- Routing is client-side only: an unknown URL renders an inert not-found page with a link home.

A full security policy, threat model, and audit report is in
[docs/SECURITY.md](docs/SECURITY.md). Report vulnerabilities privately via
[GitHub security advisories](https://github.com/frama21/nata-sort/security/advisories/new)
(see [`/.well-known/security.txt`](public/.well-known/security.txt)).

## Documentation

Detailed project documentation lives in [`docs/`](docs/). At the root:
[CONTRIBUTING.md](CONTRIBUTING.md) (how to contribute) and [CHANGELOG.md](CHANGELOG.md) (release
history). The full product and code reference, in Indonesian, is [PRODUCT_KNOWLEDGE.md](docs/PRODUCT_KNOWLEDGE.md).

| Document | Purpose |
| --- | --- |
| [PRD.md](docs/PRD.md) | Product requirements — vision, personas, user stories, scope. |
| [SPEC.md](docs/SPEC.md) | Functional specification — features, formats, behaviors, edge cases. |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | System architecture — modules, data flow, deployment. |
| [DESIGN.md](docs/DESIGN.md) | Software design — key decisions, rationale, core algorithms. |
| [TDD.md](docs/TDD.md) | Technical design — module internals, DB schema, sequence diagrams, limits. |
| [UI-Design.md](docs/UI-Design.md) | UI/UX — design tokens, layout, components, theming, accessibility. |
| [PRINCIPLES.md](docs/PRINCIPLES.md) | Engineering & product principles (Clean Code · YAGNI · DRY · KISS · Semantic · A11y). |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md) | Deployment guide — Docker Compose, nginx, and Firebase Hosting. |
| [SECURITY.md](docs/SECURITY.md) | Security policy, threat model, and audit report. |
| [PERFORMANCE_REPORT_2026-12.md](docs/PERFORMANCE_REPORT_2026-12.md) | Viewer performance measurements (December 2026) and the benchmark in `scripts/bench/`. |
| [brand/](docs/brand/README.md) | Logo kit (SVG/PNG), colours, and usage rules. |

### Suite design system guide

[`design-system/`](design-system/README.md) is the shared guide for NATA, RONA, and KALA: spec, tokens,
component guidance and previews, logos, and the `.creative-suite.json` contract. It is a reference, not app
code: nothing in `src/` imports it, and it is excluded from oxlint, `bun fmt`, Tailwind's class scan, Vite's
dependency scan, and the Docker build context (except `design-system/lib`, the shared contracts the build imports). It is included in the graphify knowledge graph, so the design
language is searchable alongside the code.

Do not edit it here. It is a copy of the single source at the root of the creative-suite workspace and is
updated with `node design-system/scripts/sync.ts --only nata-sort`, run from the workspace root
(`--check` reports drift if the copy was edited by hand). NATA's own components follow the guide but live in
`src/`.

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for the release history.

## License

Copyright 2026 Fajar Ramdani A. Licensed under the [Apache License 2.0](LICENSE).

The names NATA, RONA and KALA and their logos are not covered by the license. Third-party components and their
licenses are listed in [NOTICE](NOTICE); every build also writes the full list of bundled packages to
`THIRD-PARTY-LICENSES.md` (served at `/THIRD-PARTY-LICENSES.md`, and included in the MCP package).