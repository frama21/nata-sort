# Changelog

All notable changes to this project are documented in this file.

## [2.12.0] - 2026-12-24

### Added

- **NATA's own decoding engines.** Open-source libraries, compiled by NATA from pinned versions (`scripts/engines/`):
  LibRaw (RAW), hayro-jpeg2000 (JPEG 2000), jxl-rs (JPEG XL), GoPro's VC-5 decoder (GoPro RAW) and FFmpeg (video).
  They run on your device, download in the background after the page has loaded and are kept for offline use.
- **No decoder for codecs that need a patent license.** NATA ships none for H.264, HEVC, AAC, VC-1/WMV9, DNxHD/HR,
  DTS, TrueHD, WMA Pro/Voice/Lossless, QCELP, CineForm, VP8, VP9, AV1 or Opus: your browser and device decode them.
  When they cannot, the viewer says "This device does not support this format" and names the codec; when only the sound
  cannot be decoded, the picture plays with a note. Such files can still be sorted, and their details are shown.
- **Previews for HEIC, TIFF and JPEG 2000.** `.heic`, `.heif`, `.hif`, `.tif`, `.tiff`, `.jp2`, `.j2k` and `.j2c` files
  have a preview (2048 px, up to 4096 px when zoomed) and a thumbnail. Display P3 photos from an iPhone keep their
  colours. HEIC is shown by the browser itself (Safari), or NATA reads the file and your device decodes its HEVC
  pictures. TIFF covers 1-bit and fax (G3/G4), palette, 2 and 4-bit grey, signed and floating-point samples, CIELab and
  ICCLab, and CMYK through its colour profile (approximate without one). JPEG 2000 covers CMYK, palette, alpha and
  signed data. Files over 1 GB, pictures over 200 megapixels and decodes that take more than 30 seconds get no preview,
  nor do a few rare TIFF layouts and damaged files.
- **More videos play.** AVI, WMV, FLV, MPEG, VOB, TS, MTS, M2TS, MXF and other files the browser does not open play in
  NATA's own player, with seek, frame step, sound, volume and full screen, when their codecs are free ones (for example
  MPEG-1/2, DivX and Xvid, WMV 7/8, DV, ProRes, MP3, AC-3) or your device can decode them. The browser still plays what
  it can, and NATA does not convert files.
- **Video thumbnails and video details.** A video shows one of its frames with a film chip and its length. The info panel
  shows duration, size, frame rate, codecs, bitrate, capture date and camera, and videos are ordered by their capture date.
- **More formats.** `.jfif`; `.jxl` (shown by the browser when it can, by NATA's decoder otherwise); `.hif`; RAW `.arq`,
  `.ori`, `.fff`, `.srw`, `.iiq`, `.mos`, `.mef`, `.mrw`, `.mdc`, `.erf`, `.dcr`, `.kdc`, `.sti` and GoPro `.gpr`; DNG with
  JPEG XL data; video `.vob`, `.mts`, `.m2ts`, `.mxf`, `.360`, `.insv` and `.lrv`.
- **A note about files that are not shown.** Opening a folder says how many files NATA does not show and their most
  common extensions. Sidecar, system and hidden files are not counted.

### Changed

- **RAW thumbnails** are made for the photos on screen first, then for those nearest the current one. A RAW without an
  embedded JPEG gets a preview and a thumbnail from LibRaw, one file at a time (files up to 80 MB, 20 s timeout), and
  shows its true size.
- **Zooming a RAW** re-reads a large embedded JPEG at up to 4096 px, or decodes the sensor data.
- **The offline cache is larger:** about 8.6 MB (it was about 3.0 MB), because it holds the decoding engines. An
  engine is only run when a file needs it.
- **Dependencies.** The packages `libraw-wasm` and `mediainfo.js` are replaced by NATA's engines; `geotiff` reads TIFF.
- **Licenses.** `NOTICE` names every engine and its license (LibRaw and FFmpeg are LGPL), `THIRD-PARTY-LICENSES.md`
  includes their license texts and the packages that only the background workers use, and Settings > About names FFmpeg,
  LibRaw and DNG.

### Fixed

- **LibRaw now runs in the production build.** The released package used `new Function`, which the Content Security
  Policy forbids, so every LibRaw decode failed there. NATA's build of LibRaw uses none; the policy is unchanged.
- **Video details are no longer blank** in the production build.
- RAW thumbnails are no longer lost when the photo list changes while one is being decoded.
- Portrait Apple DNG previews are upright.

### Security

- Every decoder runs in a worker with size and time limits, and none uses `eval`.
- An override keeps `hono` at 4.13.26 or newer (a development dependency), so `bun audit` stays clean.

## [2.11.1] - 2026-12-20

### Changed

- **Toolchain: Bun 1.5.0 and TypeScript 7.1.** `package.json` (`packageManager`, `engines`, `@types/bun`, `typescript` `~7.1.2`) and the build stage of the `Dockerfile` (`oven/bun:1.5.0-alpine`) follow. No change to the app. The suite (1,475 tests, 100% coverage in every area, `bun run check`, `bun audit`, build, Playwright) was run on both.

## [2.11.0] - 2026-12-20

### Added

- **Custom colours for folders and labels.** A folder's colour popover and the Label row of the catalog panel end in a
  custom cell (a rainbow ring) that opens a colour picker: a saturation/brightness area, a hue slider, a hex field
  (3 or 6 digits, with or without `#`) and, where the browser has `EyeDropper`, an eyedropper. The colour previews
  live and is saved once, on pointer release, Enter or an eyedropper result; Escape closes and keeps what was saved.
  Arrow keys move 1 unit, Shift+arrows 10; touch targets are 44 px. A custom folder colour is stored as `#rrggbb` in
  `folders[].color`, a custom label as `colorLabel: "#rrggbb"` in the shared catalog.
- **A "Custom" chip in the filter bar** matches every photo whose label is a custom colour.
- **MCP `set_marks` accepts a hex label** (a lowercase `#rrggbb`) next to the five presets and `none`, in the tab and
  without one; the `list_photos` label filter takes `custom` for any hex label.

### Changed

- **Core engines are flat.** `catalog`, `collections`, `db`, `files`, `folders` and `recent` are now engines of their own under `src/core`, beside `project`, `session`, `media` and `ports`, each with its own door (`@/core/<engine>`). No behaviour change.
- **`src/features/sorter` is split into feature modules** (`project`, `welcome`, `editor`, `viewer`, `gallery`, `catalog`, `folders`, `inspector`, `mcp-bridge`, `shortcuts-help`, `settings`, `suite-workflow`, next to `media`) that follow the structure rules, enforced by `bun run check:structure` and the oxlint rule `nata/structure`. Helpers shared by several modules moved to `src/shared`. No behaviour change.
- **Developer tooling: SonarQube.** `bun run sonar:setup`, `bun run sonar` and `bun run sonar:export` start a local SonarQube (and its MCP server) in Docker, scan the project with coverage and export the open issues, as in RONA. The scan is at 0 issues and 100% coverage.
- **Code quality pass (SonarQube, knip).** Every SonarQube finding is fixed (nested ternaries, cognitive complexity, ARIA
  roles replaced by `<output>`, `<fieldset>` and `<section>` where the look is the same, read-only props, modern array and
  number APIs), and the dead exports and empty test folders knip found are gone. Two small behaviour changes: while a batch
  sort runs, a failing progress callback no longer logs a spurious failed operation for a photo that was sorted, and an MCP
  `where.folder` that is not text is answered `INVALID` (it was `NOT_FOUND`). `mcp/tools/index.ts` is now
  `mcp/tools/register.ts`, so its coverage is measured. Fixed waits in two e2e specs are polls.
- **Recent log rows are simpler.** Each row shows the file name with "to Good" under it (no "Copied" or "Moved": the icon says which, and has an accessible name), and the time at the right.
- **Filter: a dot on the button, Reset in the menu.** While a filter is on, the top bar's Filter button wears a small dot and the filter menu shows Reset on the same line as its title. The result count ("12 of 240") and Reset that sat under the photos and the grid are gone, on a phone and on the desktop (an empty result keeps its "Reset filters").
- **The shortcut legend under the canvas is shorter.** It lists only "Sort into a folder", "Previous or next" and "Undo"; "Rate", "Next unsorted" and "All shortcuts" are no longer in it (the shortcuts still work and stay in the guide).
- **The start screen and the workspace are two pages.** `/` is the `WelcomePage` of the `welcome` module and `/project/:projectId?` the `ProjectPage` of the `project` module. The app keeps one session (and the AI agent bridge and the error banner) in a `SessionLayout` around both, so opening a project, Back and the lift-away of the start screen behave as before. No user-visible change.
- **The MCP bridge and the Settings MCP tab no longer carry "Claude" in code names** (`ClaudeBridge` is `AgentBridge`, `ClaudeCodeTab` is `McpTab`; AI agent wording). No user-visible change.
- **`src/core` follows the frontend structure rules.** One folder per kind of content (`constants/`, `types/`, `helpers/`, `services/`, `stores/`), one suffixed file per topic, a barrel in every folder, imports only through barrels, layers pointing down, files of at most 300 lines (`createSession` is now composed from 18 topic services), and tests in a unit/integration/fixtures/mocks pyramid. Enforced by `bun run check:structure` and the oxlint rule `nata/structure`. No behaviour change.

- **Phone single view: the marks lie over the photo.** The rating, label and flag rows are laid over the lower edge of the photo
  (a portrait photo then fills the whole area); a small round button above the strip hides or shows the filmstrip. While the
  photo is zoomed in, the marks and the strip step aside, the photo takes their room and the zoom tools appear; they go back
  when the photo is fitted again.
- **The update bar has no "Later".** A new version of the app is always taken: the bar offers **Reload** only (still disabled while a save is running), and the router brings the user back to the same page.
- **The photos around the current one are prepared in the direction you are going.** The window is `[current, +1, -1, +2, +3]`
  going forward and flips to `[current, -1, +1, -2, -3]` after two steps back in a row; it follows the filter. The image
  warm-up (two decodes at a time), the metadata reader and the RAW preload use it, most urgent first, and skip work for a
  photo you already left. Photos of 12 MP and up look one ahead only (a longer look-ahead slowed them in the benchmark), and a
  photo that stays in the window is not decoded again.
- **Memory is let go outside the window.** Preview URLs outside the window (and the filmstrip cells next to it) are revoked
  at once, except while the grid is open; the number of live object URLs over 500 steps fell from 400 to 28. RAW previews
  more than 12 places from the photo in view are revoked too. The photo in view has a RAW decode lane of its own, so a
  neighbour still being decoded never makes it wait. After a far jump to a RAW its small thumbnail stands in for the
  previous photo while the preview is made.
- **The filter menu and the label colour picker have titles, and every flag, star and label has a tooltip** with its name
  and shortcut.
- **Before and after numbers** for all of this are in `docs/PERFORMANCE_REPORT_2026-12.md` (RAW stepping 304 to 50 ms median on the desktop, 1,385 to 650 ms on a phone).
- **RAW previews are ready before you step to them.** The embedded JPEG of the photos around the one in view is decoded ahead (one at a time, in the direction you are going); the slow sensor decode runs only when a photo with a small preview stays in view for a moment, or when you zoom past 100%.
- **The shared catalog `.creative-suite.json` is `schemaVersion` 2.** A v1 file is still read and rewritten as v2; a
  build that only knows v1 opens a v2 catalog read-only, and a version above 2 is read-only here too.
- **The folder palette is seven presets plus a custom colour.** `bg-folder-8` is no longer offered; it is still read
  and shown, and stays the neutral fallback for an unknown colour. The project database stays at schema `"2.0"`.
- **Rating, label and flag are rows of icons you tap, not dropdowns.** The grid's filter bar has five stars, label circles (with Custom) and No flag / Picked / Rejected, then Unsorted; on a phone it wraps to two lines instead of scrolling sideways. On a phone, the single view shows the same rows to mark the photo in view, and the Sort sheet holds only the folders and is as tall as they need; on a wider screen the left panel marks the photo, so nothing repeats it under the photo and only the filter's count and Reset show while one is on. The flag has the same icons, names and order everywhere (the filter, the marks row, the left panel, the thumbnail chips): Picked is a flag with a check on the left, No flag an outlined flag in the middle, Rejected a flag with a cross on the right (it was "None", a plain flag and an X). In the 240 px left panel the flag control is icons only.
- **On a phone the grid is for acting on many photos at once.** With nothing selected the grid goes down to the bottom bar with no folder buttons and no panel. Once photos are selected a dock appears above the bar: the folder buttons on a dark panel, and above them, floating over the grid, the rating, flag and label icons (each group in its own box, with a shadow). The grid has no gap above the dock and its end padding is as tall as the folder panel. Every button acts on all selected photos (a tap on a folder sorts them all, then the selection and the dock go away). The bar reads "N selected", **Sort** (the normal bar's button: the folders sheet, where Copy or Cut is chosen) and Cancel; the "Copy to folder" menu is gone. The single view keeps its one-tap folder row.
- **The top bar has a project menu and a Filter button, on every screen size.** The mark and the project name are one button: Rename project…, Switch project › (the other recent projects) and Close project (the separate Close button is gone). In its place is a Filter button, accented while a filter is on, that opens a menu of every filter (rating, flag, label, Unsorted) in the grid and the single view alike; the filter row above the grid is gone, only the count and Reset show while it is on.
- **Filter by folder.** The filter menu has a Folder row: the sort folders as chips in a one-line carousel you slide sideways, so many folders never widen the menu. A photo sorted into any chosen folder stays; choosing a folder turns Unsorted off. A removed folder leaves the filter. MCP `where` accepts `folder`.
- **The phone's details button is a "?" like the desktop's Help button** (it was a panel icon); it still shows and hides the details sheet.
- **On a phone, Previous and Next show only in the single view**; the grid's bottom bar has just Sort and the switch to Single.
- **On a phone the grid's filter is one "Filter" dropdown button** (with a count of the filters that are on) holding rating, flag, label and Unsorted; the rows of icons stay on larger screens.
- **The grid fills the screen on a phone** instead of stopping at 72% of its height with a blank band under it.
- **Bigger, uniform previews in the grid and the filmstrip.** Every grid cell is the same 3:2 size (portrait photos are cropped to it) and the grid has fewer columns, 5 on a wide desktop, then 4, 3 and 2 on a phone, so a picture is about 130 px or more instead of 85 px. The filmstrip items are 144 x 96 px (96 x 64 px on a phone) instead of 108 x 72 (72 x 48); the strip is 112 px high (80 px). The design system documents it as NATA's exception.
- **The install dialog shows real-looking screenshots.** `public/screenshots/` holds four WebP images (sorting and grid view, on a 1280x800 desktop and a 390x844 phone at 2x) of a demo folder of generated landscapes with EXIF, replacing the two old PNGs of grey gradients. The manifest lists all four; `scripts/capture-screenshots.ts`, which only made the old ones, is gone.
- **`PRODUCT_KNOWLEDGE.md` moved to `docs/`.** The README now opens with the NATA logo, a tagline and badges, like RONA's. Four empty folders left over from earlier moves were removed.
- **`bun test` replaces Vitest, `happy-dom` replaces jsdom, `bun check` replaces `tsc`, `bun fmt` replaces
  Prettier.** The tests run in about 7 seconds instead of 19, the type check takes under a second, and every package
  script runs on bun (`[run] bun = true`), not on a Node found by shebang. The formatting options moved from
  `.prettierrc` into `bunfig.toml`; the formatting is the same.
- **The app logic is a headless engine.** `src/core` is plain TypeScript with no React, DOM or translations (checked by
  its own DOM-free type project, lint rules and `bun run check`): the project database, the shared catalog, folders and
  files, recent projects, metadata and the sorter session itself (`createSession`: state, subscribe, actions). It reaches
  the browser through ports (a folder, small storage, the RAW decoder) and speaks with notice codes, not text. `src/app`
  is the adapter: it hands the engine its ports, turns notices into toasts, and binds the session to React
  (`useSessionFacade`, `SessionBound`). `useFileSystem` (1,970 lines) is gone and the screens only draw. Nothing
  changes for users: 3,000 photos open in the same time, sort and undo the same, on desktop and on a phone.
- **The MCP server without a tab uses the same engine.** `mcp/disk.ts` no longer has its own copy of the shared catalog
  writer: a Node `FolderPort` (`mcp/node-folder.ts`, over `node:fs`, with atomic writes) lets it call the engine's
  `readCatalog`, `writeMarks` and `appendAudit`, the code the tab already runs. What agents see does not change.
- **Every line of the app is covered by a test** (1,097 tests, up from 413). `bun run test:coverage` writes the
  coverage and `bun run check:coverage` fails when an area drops below its baseline. Two guards no input could reach
  were removed (`undoLastOperation`, `decodeRawThumbnail`); behaviour is the same.

### Fixed

- **Stepping back through large photos is faster again.** The loading placeholder of a thumbnail no longer shimmers; a strip or grid of animated layers over big photos that were still loading slowed the viewer's own decodes (24 MP step back, desktop: about 175 ms median, back to about 105 ms).

- **RAW stepping on a phone.** The embedded preview of a RAW photo is now decoded in a small pool of workers instead of on
  the main thread, with a cheaper resize and the photo size read from the JPEG header. On a Galaxy Note10 stepping back
  is 125 ms (was 577), stepping forward 117 ms (was 713) and a long jump 679 ms (was 1097). Falls back to the main
  thread where workers are unavailable.

- **Portrait RAW photos show upright.** The embedded preview of a CR2 (and other TIFF-based RAW files) is stored sideways;
  the orientation tag of the file is now applied to the preview and the thumbnail, and to the size shown in the details.
- **The first-photo loading spinner is centred** in the viewer (the skeleton no longer drops out of its absolute position).
- A failed save of a folder's colour said "Failed to save shortcut"; it has its own message now.
- The packed MCP server (`npx -y <origin>/mcp`) imported `ws` without declaring it, so it could not start on a machine
  without `ws`; the package now lists it as a dependency.

## [2.10.0] - 2026-12-14

### Added

- **Rename project** in a recent project's ⋮ menu on the start screen, above Remove from recent: a name for NATA's list
  and top bar, kept when the project is opened again; the folder on disk keeps its name.
- **GitHub links**: an icon button in Settings > About after Install NATA, and one on the start screen before Help; both
  open NATA's repository in a new tab.

### Changed

- The Help button (?) is named "Keyboard shortcuts" when it opens Settings on Shortcuts, without the `?` hint.
- In the phone layout (below 720 px, or without a mouse or trackpad) Settings has no Shortcuts tab (MCP was already
  hidden on touch devices); Help is gone there without a project, and with a project it is a Show/Hide details
  button that opens or closes the photo details at once (no menu).

### Fixed

- After Help (?) opened Settings on Shortcuts, the Settings button opened on Shortcuts again: Settings now always opens
  on About, and only Help and `?` open Shortcuts.

## [2.9.0] - 2026-12-14

### Added

- `robots.txt` that keeps every search engine and crawler out (`Disallow: /`): NATA is a private, local-first tool, so its
  web build should not show up in search results.

### Changed

- Settings > About is laid out as RONA's (suite guide SettingsDialog): app, project, privacy and actions as groups split
  by a line, with a **Suite workflow** button that opens the same dialog as the Help menu and an **Install NATA** button
  beside it until NATA is installed (no description text any more; without the browser's install offer it shows a
  toast with where the browser's own install option is); the help topics follow.
- The Help (?) button opens Settings on Shortcuts directly; it is a menu only below 1080 px with a project open (Show/Hide
  details, Keyboard shortcuts). Suite workflow and About NATA moved to Settings > About.
- Suite workflow dialog: the NATA and RONA step titles link to their web apps (`nata.frama.my.id`, `rona.frama.my.id`,
  new tab), and KALA carries a "Coming soon" badge.
- Settings > MCP matches the suite guide's "Cara memakai per agent": step 1 has no standalone config any more; the agents are grouped by config format (Claude Code, Claude Desktop, Cursor, Windsurf and Gemini CLI under `mcpServers`, then VS Code, then Codex CLI), each with where that agent reads the config, and its own copy button ("Copy config for {agent}"). The `mcpServers` section opens by default. The suite guide copy in `design-system/` is synced.

## [2.8.3] - 2026-12-13

### Added

- Apache License 2.0: `LICENSE`, `NOTICE` (copyright, the brand names and logos excluded, and the third-party components that need their own note: LibRaw under LGPL 2.1, MediaInfoLib, ExifReader under MPL 2.0, the Inter font under OFL 1.1, Lucide, class-variance-authority), and `"license": "Apache-2.0"` in `package.json`. The build writes the bundled packages' licenses to `dist/THIRD-PARTY-LICENSES.md` and ships `LICENSE` and `NOTICE` with the app; the MCP package (`dist/mcp`) carries all three and declares its license.
- `CONTRIBUTING.md`: setup, branches and commits, the code rules, tests, the pull-request checklist, releases and security reports. The README links it and was brought up to date (language and theme in Settings, the full shortcut list, dev port 5174 for MCP, `connect-src`, how state is stored, folder layout). Its MCP section now matches Settings > MCP: "Using with an AI agent" for any MCP agent, the copied `npx` config needs no install, the switch is "Allow AI agents to control NATA", and the server needs Node 24. SECURITY, ARCHITECTURE and PRINCIPLES call it the AI-agent (MCP) bridge.
- Settings > MCP lists the config formats some AI agents read instead of `mcpServers`, each folded in its own section with a copy button: VS Code (`.vscode/mcp.json`, `servers`) and Codex CLI (`~/.codex/config.toml`). They follow the port like the main config. A small `AccordionSection` primitive (design-system Accordion) folds them.

### Changed

- MCP wording is universal: the README section is "Using with an AI agent (MCP)", with the other agents' formats and the development setup in expandable blocks, and the code comments say "AI agent" instead of naming one product. The suite guide copy in `design-system/` is synced.

## [2.8.2] - 2026-12-13

### Changed

- UI strings moved from the two tables in `src/shared/i18n/language/` into a `locales/{en,id}.json` next to the code that uses them (`features/sorter/components/locales`, `app/layouts/locales`, `shared/components/locales`, …). `src/app/i18n` globs every `locales/` folder and registers it, and the i18next options moved to `src/app/config/i18n.config.ts`; `src/shared/i18n` is gone. No key changed.

### Fixed

- Dates in Photo info and the catalog dialog name the month in the UI language ("13 Dec, 2026"); the month was always Indonesian ("Des").
- The Undo and Unsorted buttons under the sort folders are text only, as in the design system: in Indonesian, "Belum disortir" with an icon overflowed the 240 px panel.
- On touch screens the filter chips (44 px there) are no longer clipped by the 40 px filter row.

### Security

- `minimatch` (via `vite-plugin-pwa` → `workbox-build` → `glob`, build-time only) is pinned to `>=11.0.10` through `overrides` for GHSA-3924-r96c-gp9w, so `bun audit` is clean again.

## [2.8.1] - 2026-12-04

### Changed

- **Package manager: pnpm → bun 1.4.5+.** `bun.lock` replaces `pnpm-lock.yaml`; the `overrides` and the exifreader build permission (`trustedDependencies`) moved from `pnpm-workspace.yaml` into `package.json`. Commands are `bun install` and `bun run <script>` (`bun run test`, not `bun test`). The Docker build stage is `oven/bun:1.4.5-alpine` only (no Node image): `bun run --bun build` runs the scripts, tsc and vite on bun, and the MCP package is packed with `bun pm pack`.
- The build splits React, React Router and i18next into their own chunks (`build.rolldownOptions.output.codeSplitting`), so the entry chunk drops from 646 kB to 269 kB, the "chunks larger than 500 kB" warning is gone, and those libraries stay cached across releases.

### Fixed

- `docker build` works again: `.dockerignore` left out all of `design-system/`, but the build imports its `lib/` (the MCP bridge contract and the dev route).

### Security

- `cross-spawn` (via `@modelcontextprotocol/sdk`) is pinned to `>=7.1.0` through `overrides` for GHSA-ghv9-86vm-4v8m, so `bun audit` is clean again.

## [2.8.0] - 2026-11-29

The suite release: NATA now follows the shared design system, shares one catalog with RONA and KALA, and can be driven by Claude Code.

### Added

- **Shared catalog (`.creative-suite.json`).** Rating (Shift + 1 to 5), colour label (Shift + 6 to 9) and flag are stored in the project folder and shared with RONA and KALA. Metadata follows the file when it is cut, undone or renamed outside NATA (fingerprint match, `missing` entries kept, ambiguities asked). Writes re-read, merge, bump `revision` and keep a `.bak`; a damaged catalog has a banner with "Restore from backup" or a new start; keys NATA does not know and newer schemas are preserved. A `source` field links an export to its original. A unit contract test opens the suite's shared fixture folder (`design-system/lib/suite-fixture`).
- **Folder collections.** Each sort folder is a collection in the catalog, so RONA and KALA see the same folders. When another app renamed, deleted or changed one, NATA asks on open and applies it to the disk without overwriting anything.
- **Project databases of the other apps** can be read (`readProjectDb`), read only.
- **Filter bar** (rating, labels, flag, unsorted, count, Reset) over the grid and the filmstrip; compact catalog chips on thumbnails.
- **Claude Code (MCP).** An MCP server (`node mcp/server.ts`) with tools to list, mark, plan and sort photos, manage folders, set the mode and undo. It talks to the open tab over a loopback WebSocket (off by default, Settings > MCP, desktop only; only NATA origins, one tab). Without a tab it can read a project folder and write marks to the catalog. Cut, deleting a folder and sorting more than 20 photos need confirmation; every call is logged in `.nata-sort-mcp-log.jsonl`.
- **Help > Suite workflow**: a dialog with the four steps of the suite (Sort, Edit, Video, Claude Code) and "You are here" on NATA (English and Indonesian).
- Project URLs (`/project/<id>`) with a "Resume project" screen, an external-change check of `.nata-sort-db.json` when the window returns, info toasts, tooltips with shortcuts on every icon-only control, a loading line on the splash.
- Large folders: the grid and the filmstrip are virtualized.
- WebKit (iPhone 14) smoke test: NATA says the browser is not supported without errors, and Settings, Help and About still work.

### Changed

- **Settings > Claude Code is now Settings > MCP** and speaks of "AI agent" everywhere (switch, status, toasts, Suite workflow step 4), since any agent that supports MCP can connect, with a "Connect an AI agent" section: three steps and an MCP config you can copy (adds `NATA_MCP_PORT` when the port is not the default). The Suite workflow step 4 points to it.
- `pnpm build` also packs the MCP server as the file `dist/mcp` (an npm tarball: one bundled file, no install, served with `Cache-Control: no-cache`; its `bin` is the suite's launcher, which re-downloads the server on each start so npx never keeps an old copy), so the copied config runs `npx -y <app address>/mcp`. The dev server serves the same package at `/mcp` (packed on each request), so Settings > MCP points only at `<app address>/mcp` in dev too, with no path into the repo.
- **Design system.** NATA follows the shared guide (`design-system/`): tokens, TopBar, Launcher, SettingsDialog, ShortcutHelp, ConfirmDialog, MediaThumbnail, CanvasToolbar, ActionBar, SelectionBar, flat panels, phone sheets, Base UI primitives, one button component, calmer motion and plainer wording.
- **Tooling.** oxlint replaces ESLint (with custom `nata/*` rules), the project is TypeScript only, every dependency is on its latest release (TypeScript 7), and the MCP server packages are dev dependencies.
- Below 1080 px the details open from the Help menu; the catalog controls sit in their own panel section; the phone action bar reads Previous, Sort, Grid, Next.

### Fixed

- The MCP tab no longer overflows the dialog on the right.
- A rating followed at once by a sort could leave the copy with rating 0 in the catalog. Marks, move tracking and folder-collection writes now run one after the other in the order the user did them (they used to queue only at the final write, after fingerprinting).
- Opening a folder asks for read-write access in the picker (`id: "nata-project"`). On Chrome Android the picker granted read-only access, so the shared catalog could not be written ("Could not update the shared catalog").
- Other apps' content in a sort folder is never destroyed: deleting a folder removes only NATA's files and keeps the directory when anything else is in it; adding a folder named like an existing directory is refused.
- Cut on Chrome for Android falls back to copy-then-delete when `move()` throws.
- An unreadable `.nata-sort-db.json` is copied aside instead of being replaced; a newer database is never overwritten.
- Phone layout, sheets, hover loupe and input-method (IME) folder names, among smaller fixes.

### Security

- The MCP bridge refuses messages over 2 MiB and no longer stops on a socket error; folder names read from the database are bounded and checked. Audit of 2026-11-29 and accepted risks: `docs/SECURITY.md`.

### Removed

- Dead code (unused carousel dependency, Checkbox, `KbdGroup`), the NATA / RONA / KALA switch in the top bar, the second Single / Grid switch, and the phone tool row above the progress bars.

## [2.7.0] - 2026-10-24

### Added

- **Updates are visible.** A new version used to wait silently until every tab was closed. It now
  downloads in the background and a bar under the top bar offers **Reload** or **Later**. **Reload** waits while a save is running, reloads only the tab
  you clicked in, and cannot loop. The app checks for a new version hourly and when you return to a
  tab left open for a while.
- **Install from Settings.** **Settings → About** has an **Install app** button where the browser
  allows installing, and a short browser-neutral hint where it does not. The app shows nothing on its own (Chrome may show its own small, dismissible hint).
- **"Ready to work offline"** appears once, the first time everything is cached.
- **Manifest:** install-dialog screenshots (`public/screenshots/`, regenerate with
  `node scripts/capture-screenshots.mjs`), categories, and `launch_handler: navigate-existing` so
  launching the installed app focuses the window that already holds your project. A missing file
  now returns 404 instead of the app shell.
- **A real boot screen.** While the app loads you now see the NATA mark over an indeterminate
  progress bar, instead of a blank page and a small spinner. It is part of `index.html` (inline
  styles, so it paints before the bundle) and `BootSplash` continues it once React takes over, so it
  does not blink. It fades in after 120 ms, so a fast or cached load never flashes it. Reduced motion
  turns the sliding bar into a pulse.
- **Welcome to workspace transition.** Opening a folder no longer snaps from the start screen to the
  sorter: the start screen lifts away (fade, 16 px up, slight shrink) while the folders panel and
  the details panel glide in from their edges and the canvas rises in, staggered (460 ms). The start
  screen stays mounted but inert for 300 ms, so nothing is clickable mid-transition. The phone
  action bar slides up. Reduced motion makes it instant.
- **Closing a project animates too.** **Close project** first plays the opening in reverse: the
  folders and details panels slide back out to their edges and the canvas sinks and fades (280 ms),
  then the start screen rises in. The workspace is inert while it leaves, so a second click or a stray
  key does nothing. Reduced motion closes at once.
- **Exit animations.** Dialogs, drawers and sheets fade and slide out (and the backdrop with them)
  instead of vanishing; toasts slide out before they are removed.
- **No blank frame between photos.** Stepping to another photo keeps the previous one on screen,
  with a "Loading…" chip if the next takes more than a beat (RAW decoding, large files), and fades the
  new photo in over it. Thumbnails fade in as they load. The viewer used to go blank or show a
  skeleton, then pop the image in.
- **Sort feedback.** The sort badge on the viewer and on thumbnails pops in; new folder rows and
  Recent Log entries rise in; Single and Grid fade in when you switch; the filmstrip glides to the
  current photo (instant on first show and under reduced motion).
- **Closing the tab is guarded while a write is in flight.** A `beforeunload` warning appears only
  while a project write or a copy/move is actually running; a saved session closes without a prompt.
- **A viewer error with Try again.** A photo or video that cannot be decoded now shows "This file
  could not be displayed" with a **Try again** button (it was a broken image or an endless spinner).
  A RAW whose preview failed has the same button; its decode used to be attempted only once.
- **Thumbnails load with a skeleton** and fall back to the format placeholder when the image cannot
  be decoded, instead of showing a blank or broken square.
- **Empty folder message.** Opening a folder with no supported photos now says so (and does not
  announce "Project loaded"); the message has a close button. Unreadable files are skipped with a
  notice instead of aborting the whole open.
- **Empty Recent Log** shows a hint instead of disappearing, so the Info panel no longer jumps when
  the first photo is sorted. Selection changes are announced to screen readers.
- **Haptic tick on supported devices.** A short vibration confirms a sort (a pattern marks a failure)
  where `navigator.vibrate` exists (Chrome on Android); it does nothing elsewhere and under reduced
  motion.
- **Faster first load.** The lazy `SorterPage` chunk is now preloaded from `index.html` instead of
  being discovered after the entry script runs (lab, Fast 3G, cold cache: LCP about 3.85 s to 2.97 s).
- **Close project.** While a project is open the top bar shows a **Close project** button (icon
  only on phones). It returns to the start screen; progress is already saved in the folder.
- **Recent projects on the start screen.** Folders you opened are listed with their name, photo
  count and last update (relative time); click one to reopen it (the browser may ask for access
  again). A ⋮ menu offers **Remove from recent**, which only forgets the list entry and never
  touches the folder. Lists longer than 5 scroll and are virtualized. The list lives in this
  browser's IndexedDB (`nata-recent-projects`, max 30 entries, handles never leave the device).
- **App version** under the recent list, read from `package.json`.
- A small `DropdownMenu` primitive (native popover) and shared placement helper
  (`shared/lib/floating.ts`), also used by the tooltip.
- **Changelog tab in the Settings dialog.** A tab, **Changelog**, shows this file as a vertical
  timeline (version, date, Added/Changed/Fixed/Security groups, rendered `code` and **bold**). The
  list is virtualized with `@tanstack/react-virtual`, and the tab loads lazily on first open, so
  the CHANGELOG text and the library stay out of the initial bundle.

### Changed

- Phone single view: the photo fills the space left under its header and sits in the middle at any screen height (it used to hug the top on tall phones). The one-tap folder row above the action bar is a swipe carousel that snaps to each button, however many folders there are.
- **The project state file is now hidden: `.nata-sort-db.json`** (was `nata-sort-db.json`), so it
  no longer clutters the folder in a file manager. Projects saved under the old name
  (`nata-sort-db.json`, `nata-photo-db.json`, `photo-sorter-db.json`) are still read and re-saved
  under the new name on the next write; the old file is left in place. The help text says the file
  is hidden.
- **Page title, description, `<html lang>` and the PWA manifest are English by default**
  ("NATA — Local Photo & Video Sorter"), matching the app's English default language.
- **Deployment is back on nginx, configured entirely in the `Dockerfile`.** The `server/` folder
  (Express + helmet + compression) is deleted; the repo's only deploy files are `Dockerfile` and
  `docker-compose.yml`. Node now appears once, as `node:24-alpine` in the build stage (pnpm 12.8.1
  via corepack; `pnpm-workspace.yaml` is copied before install so `overrides` match the lockfile).
  The runtime is `nginxinc/nginx-unprivileged:stable-alpine` (non-root, `:8080`) with the same CSP,
  cross-origin isolation, HSTS and `Permissions-Policy` headers, `GET`/`HEAD` only, immutable
  `/assets/*`, `no-cache` for everything else, real 404s for missing assets, SPA fallback,
  `application/manifest+json` for `.webmanifest`, gzip, and `/healthz`. `TRUST_PROXY`, `HOST`, `PORT`
  and `STATIC_DIR` are gone. The healthcheck uses `wget`; the Compose memory limit drops to 128M.
- **Motion feels fluid, not abrupt.** Durations are a little longer (120/180/280 ms), entrances use a spring-out curve (`--ease-out`) and exits an accelerating one
  (`--ease-in`). Only `opacity` and `transform` animate, and reduced motion still zeroes them.

### Fixed

- **Side panels were clipped on short screens.** On a desktop window with little height, the
  Sort Folders, Photo Info, Recent Log and Statistics cards were squeezed to fit and their content
  (and buttons such as Undo) was cut off. The panels now keep each card's height and scroll.
- **Start screen heading order.** "Recent projects" was an `h3` straight under the page `h1`; it is
  now an `h2`.
- **A failed sort skipped the photo.** After a failed copy/move the viewer moved on to the next photo;
  it now stays on the failed one so it can be retried.
- **A folder that could not be deleted was reported as deleted.** The "deleted" toast and the list
  update now follow a successful removal only.
- **Spinners froze under reduced motion**, which looks like a hang. They now pulse instead of rotating.
- **Browser-unsupported message was hard-coded Indonesian.** It now uses the translated text.
- **Ctrl+Z twice in a row could undo the same step twice**, and a thrown error during sort or undo
  surfaced as an unhandled rejection. Both now show a failure toast.
- **"Project loaded" was announced twice** (by the database layer before the scan, and after it).
- **A sort that fired twice ran twice.** Key auto-repeat or a double tap on a folder button copied or
  moved the same photo again: Copy logged two operations (and the second undo failed), Cut ended
  in a failed state. A photo already being sorted is now skipped, for single and batch sorts.
- **Escape in a nested dialog closed the dialog behind it.** React bubbles `close` through the
  component tree; `Dialog` now only reacts to its own `close`.
- **The filmstrip scrolled the whole page.** Centring the current photo used `scrollIntoView`, which
  also scrolled `main`, so the viewer jumped on every step when the strip was below the fold. It
  now scrolls the strip only.
- **Recent Log keys.** Operations of one batch could share a timestamp, giving duplicate React keys.
- **Service worker error in `pnpm dev`.** The console showed "The script has an unsupported MIME type
  ('text/html')" because the dev server has no `/sw.js` and answered with `index.html`. The service
  worker is now registered in production builds only (production serves `sw.js` as JavaScript).
- **Toast alignment on touch screens.** The icon and message sat at the top while the close button
  (44 px on touch) was centered, leaving them about 8 px off. The row is now vertically centered.
- **Top bar wordmark on phones.** The "nata" wordmark next to the mark is no longer hidden below
  640 px while a project is open.
- **Changelog tab on phones.** The panel was as tall as the whole changelog (~9,500 px, every row
  mounted) because its wrapper grew with `flex-1` in a column layout. It is now a fixed-height
  panel that scrolls inside, and the virtual list mounts only the visible rows again.
- **Tooltips are never clipped or covered.** `WithTooltip` is now a native `popover` (top layer),
  so panels with `overflow` no longer cut it off and it shows above modal dialogs. It opens above
  the control by default, flips below when there is no room, and is clamped to the viewport;
  Escape dismisses it and touch taps no longer leave it stuck open.
- **Sort Folders panel breathing room.** Wider folder column (288 px), default card padding,
  larger gaps between sections and roomier folder rows, so the mode tabs, shortcut hint and
  action buttons no longer feel cramped or truncated.

### Changed

- Phone single view: the photo fills the space left under its header and sits in the middle at any screen height (it used to hug the top on tall phones). The one-tap folder row above the action bar is a swipe carousel that snaps to each button, however many folders there are.
- **Next and previous photos are decoded ahead of time.** While you look at a photo, the viewer
  warms the decode of its neighbours, so stepping with the arrow keys or Space shows the next image
  without the loading skeleton. Video and RAW are skipped.
- **Deleting a sort folder asks first.** The trash button opens a confirmation (it deletes the folder
  and every file inside it from disk, which cannot be undone). The safe choice, *Keep folder*,
  has focus. Documented as risk R1 in PRODUCT_KNOWLEDGE.
- **A rejected folder name is explained under the field.** The name stays in the input (it used to
  be cleared), the field is marked invalid and linked to the message, and no toast repeats it.
- **No folder yet on a phone or tablet.** The empty middle of the bottom action bar is now an
  *Add a folder* button that opens the folders sheet.
- **Toasts clear the action bar between 768 and 1023 px.** They used to overlap its buttons.
- **The canvas fills the screen below 1024 px**, removing a second background tone under the filmstrip.
- **The Changelog tab shows a spinner while it loads** and, if its chunk cannot be downloaded, an
  inline message instead of replacing the whole workspace with the route error page.
- **The grid opens on the current photo.** Switching from the single view back to the grid scrolls
  it to the photo you were on instead of the top.
- **Status indicator in the top bar.** File activity (sorting, undo, saving, reading a project) now
  reports in an indicator left of Close project instead of toasts and the footer: a spinner while
  reading or saving, a green check when saved, a red cross when it failed, beside the message
  ("Moving x…", "x done", idle "Saved"). Desktop always shows the message; on phones the icon stays
  and the message appears and disappears. A failure stays until clicked or the next operation
  starts. "Saving…" now reflects real project writes. The footer's "Saved" is gone (it keeps the
  counts); folder, shortcut, validation and recents messages stay toasts. On phones the "nata"
  wordmark slides up and fades out while the indicator has a message, so a long message such as
  "Project loaded successfully" fits, and slides back down when the message clears.
- **One Settings dialog.** The top bar now has a single help icon ("Help & settings") that opens
  **Settings** on the **Shortcuts** tab. Tabs: Shortcuts, Appearance (theme Light/Dark and
  language English/Bahasa Indonesia, moved out of the top bar), About (app, version, open project,
  privacy and safety notes) and Changelog. Layout: a vertical list beside the content on desktop,
  a scrollable tab row under a centered title on phones. Arrow keys (either axis) move between
  tabs. The dialog lives in `src/app/layouts/settings/`; the sorter feature only exports
  `ShortcutsList`.
- **State file renamed to `nata-sort-db.json`** (was `nata-photo-db.json`); see the note below
  on the fallback for existing projects.
- **Folders sheet is full width on phones** (a 360 px drawer from 640 px up, was 280 px), so folder
  names and shortcut hints are no longer truncated. Both sheets get more top padding so the close
  button no longer sits against the content.
- **Sort Folders empty state** is plain muted text instead of a dashed box with a folder icon,
  which looked like an upload drop zone.
- **Viewer header** is one row: the file name on the left (one line, truncated), and on the right
  the sort status above the file type (e.g. "good" over "Sony RAW").
- **Start screen** is quieter: the top bar drops to just the help button, with no logo,
  background or border (it returns once a project is open); the headline text is replaced by the
  NATA mark over the wordmark; and the copy now says what the app does ("Sort photos and videos
  into folders with a single keypress…") and where it runs ("Works in Chrome, Edge and Opera. Your
  files never leave this device."). The page keeps a screen-reader-only "NATA" `h1` in the top bar.
- **Move-mode tabs say just "Copy" and "Cut".** The "(Duplicate)" / "(Move)" suffixes are gone
  because the hint card under the tabs already explains each mode.
- **Help moved into the `?` dialog.** The `/help` page and its nav link are gone; the top-bar
  button is now called "Help" and opens a dialog with two tabs, **Shortcuts** and **About**
  (privacy, browser requirements, saving progress, file safety). The main navigation hides itself
  while only one view exists. The "leave this page?" e2e test was removed because no second
  route is reachable from the UI any more; the blocker itself is unchanged.
- **Redesign: "Calm Light" theme.** Pure-neutral surfaces, hairline borders, flat panels (no
  gradients, glass or blur), Inter Variable (self-hosted via `@fontsource-variable/inter`),
  a two-tone focus ring, calm 100–240 ms motion with `prefers-reduced-motion`, and dark as
  the default theme. NATA keeps its own **teal** accent (not RONA's ember) and a new mark.
  Tokens live in `src/app/styles/tokens.css`.
- **App shell**: 48 px top bar, skip link, focus moves to `main` on a route change; the
  sorter is a 3-panel workspace (folders · canvas · details) with a status bar on desktop,
  and sheets + a 72 px action bar below 1024 px.
- **Toasts** replace the navbar status badge: bottom-right (top on phones), two live regions,
  paused on hover/focus, errors stay until dismissed, duplicates shown once.
- Leaving a session mid-sort now asks in an in-app dialog instead of `window.confirm`.
- Button gets a `loading` state; Dialog gets `side` (`center | left | bottom`). Hardcoded
  "Tutup", "Loading", thumbnail labels and the grid loader moved to i18n; Indonesian copy uses
  "kamu".
- **New logo**: a tile with one corner open and a teal piece dropping into it, plus a custom
  lowercase "nata" wordmark drawn as outlines (`NataMark`, `NataWordmark`). The navbar shows the
  wordmark instead of Inter text (the heading stays "NATA" for screen readers). New app icons
  (ink tile + mark) incl. a maskable icon and an SVG favicon; `theme-color` / manifest colours are
  `#1C1C1C`. The brand kit and usage rules live in `docs/brand/`.
- `pnpm check:contrast` recomputes the WCAG pairs from the tokens and fails on colour literals
  in components.
- Removed `tw-animate-css`.

- **Renamed to `nata-sort`; the brand is now NATA.** The package, server package,
  Docker image/container, and log tags use `nata-sort`; the UI, page titles, and
  the PWA manifest say "NATA". The theme preference key is now `nata-sort-theme`,
  so the theme resets to the default once.
- **State file is now `nata-sort-db.json`** (was `nata-photo-db.json`), matching the app name.
  Existing `nata-photo-db.json` and `photo-sorter-db.json` projects are read as a fallback and
  re-saved under the new name, so no sort progress is lost.
- **Feature-based project structure** replaces Feature-Sliced Design: `src/{app,features,shared}`
  with automatic route discovery (`features/<name>/routes.ts`), per-feature tests, and
  enforced import boundaries (ESLint + `pnpm check:architecture`).
- **In-house UI primitives** replace Radix/shadcn (native `<dialog>`, ARIA tabs, CSS-only
  `WithTooltip`), removing the `radix-ui` dependency.
- Help, route fallbacks, navigation labels, and the leave-page confirmation are localized
  (EN/ID). Route `title` and `nav.label` are i18n keys.
- React Router 8, ESLint + JSDoc rules, Prettier, Vitest + Playwright test suites.

### Fixed

- **Mobile layout.** The page no longer overflows sideways on phones (closed tooltips
  stay out of layout, the status badge floats under the navbar on small screens) and
  the content now has side padding.

### Notes

- The Google Fonts `<link>` from 2.3.0 is not carried over: the CSP (`font-src 'self'`)
  blocks it. The system font fallbacks apply until the fonts are self-hosted.

## [2.3.0] - 2026-07-19

> Rebranded from **Photo Sorter** to **Nata Photo**. The on-disk state file is now
> `nata-photo-db.json`; existing `photo-sorter-db.json` projects are read as a
> fallback and re-saved under the new name, so no sort progress is lost.

### Added

- **Internationalization (English + Indonesian).** The whole UI is now bilingual
  via **i18next / react-i18next**, with a navbar language toggle. English is the
  default; the choice persists to `localStorage` (`lumen-storage`) and `<html lang>`
  follows it. Strings live one-file-per-language in
  `src/shared/i18n/language/{en,id}.json`; a module-level `t()` also localizes
  non-React code (services, the class error boundary).
- **Customizable folder sort-shortcuts.** Click a folder's badge and press a key
  to set its shortcut. Any key is accepted except reserved app actions (arrows,
  `Space`, `U`, `Esc`), modifier combinations (e.g. `Ctrl+P`), and keys already
  used by another folder — validated in `shared/lib/shortcut.ts`. Folders beyond
  the first nine can now be bound too.
- **Tooltips on every icon-only control** via a new shadcn `Tooltip` component
  and `WithTooltip` wrapper (`shared/ui/tooltip.tsx`), each localized.
- **`pages/` presentation layer** — the app shell now routes between a `welcome`
  and an `editor` page instead of one monolithic `App.tsx`.

### Changed

- Phone single view: the photo fills the space left under its header and sits in the middle at any screen height (it used to hug the top on tall phones). The one-tap folder row above the action bar is a swipe carousel that snaps to each button, however many folders there are.
- **Project restructured to Feature-Sliced Design** — `src/{app,pages,features,shared}`
  with a one-way dependency rule and a public-API `index.ts` barrel per slice, for
  readability, scalability, and easy handover. See
  [docs/ARCHITECTURE.md §3](docs/ARCHITECTURE.md).
- **UI/UX design revamp** — a distinctive "darkroom" identity: warm amber accent
  over warm-tinted OKLCH neutrals, a three-family type system (Bricolage Grotesque
  / Inter / JetBrains Mono), an ambient background, high-impact motion and
  **skeleton-shimmer** loaders (all respecting `prefers-reduced-motion`), and a
  stat-tile treatment across the sidebar panels.
- Metadata extraction, RAW decoding, and the controller hook moved to
  `shared/services/*` and `features/file-system/model/*` (behavior unchanged).

### Fixed

- **RAW dimensions & megapixels now read correctly.** EXIF exposed only the
  embedded thumbnail's size for RAW files (e.g. a Nikon NEF reported 160×120); the
  true sensor dimensions are now read from the largest embedded JPEG preview
  (worker-free, so it never contends with an in-flight RAW decode). Verified: a
  Nikon D3100 NEF now reports 4608×3072 / 14.2 MP.

### Principles

- Adopted the **longevity principles** — Readable · Understandable · Reusable ·
  Scalable · Maintainable · Easy to Hand Over — realized through the FSD structure,
  documented in [docs/PRINCIPLES.md](docs/PRINCIPLES.md).

## [2.2.0] - 2026-07-15

### Added

- Grid view lazily renders thumbnails and appends more on scroll (with a
  loader), keeping folders of thousands of photos light.
- Grid keyboard shortcuts: `Ctrl/Cmd+A` toggles select-all, `Shift+Click`
  toggles a selection range, and `Esc` clears the selection.

### Changed

- Phone single view: the photo fills the space left under its header and sits in the middle at any screen height (it used to hug the top on tall phones). The one-tap folder row above the action bar is a swipe carousel that snaps to each button, however many folders there are.
- The filmstrip and grid now scroll inside a shadcn `ScrollArea`.

## [2.1.0] - 2026-07-14

### Security

- Full security audit ([docs/SECURITY.md](docs/SECURITY.md)); dependency tree is
  now audit-clean (`pnpm audit` → no known vulnerabilities, prod and dev).
- Patched `exifreader` (`^4.38.1` → `^4.41.0`) — fixes two DoS advisories in the
  EXIF parser that runs on untrusted images.
- Moved the `shadcn` CLI to `devDependencies`, removing a large server-side
  dependency tree (hono/qs/js-yaml/babel/MCP SDK) from the production graph;
  pinned remaining dev-only transitive advisories via `pnpm.overrides`.
- Hardened the project-database load path against prototype pollution and
  unbounded memory (null-prototype maps, dangerous-key stripping, size caps).
- Stricter folder-name validation (control chars, `.`/`..`, reserved device
  names, trailing dot/space, length cap).
- Added `/.well-known/security.txt` (RFC 9116).
- Added a hardened [`firebase.json`](firebase.json) with the same full security
  header set (CSP, COOP/COEP/CORP, HSTS, Permissions-Policy, …) for the Firebase
  Hosting deployment target; `firebase.json`/`.firebaserc` are now
  version-controlled like the `Dockerfile`.

### Changed

- Phone single view: the photo fills the space left under its header and sits in the middle at any screen height (it used to hug the top on tall phones). The one-tap folder row above the action bar is a swipe carousel that snaps to each button, however many folders there are.
- **Deployment no longer uses nginx.** The app is served by a single hardened
  `node:22-alpine` container running an Express + helmet static server
  (`server/index.js`) as a non-root user: strict CSP, cross-origin isolation,
  correct WASM/manifest MIME, immutable asset caching, `GET`/`HEAD` only, and a
  `/healthz` probe.
- `docker-compose.yml` hardened: read-only root filesystem, `no-new-privileges`,
  all capabilities dropped, resource limits, log rotation, and `init: true`.

### Code quality

- Adopted the code principles **Clean Code, YAGNI, DRY, KISS, Semantic, and
  A11y** across the codebase (documented in [docs/PRINCIPLES.md](docs/PRINCIPLES.md)).
- DRY refactors: a single `mutateDatabase()` read-modify-write helper behind the
  four DB writers, and a shared `megapixelsFrom()` used by the image and video
  metadata paths.
- Accessibility: restored user zoom (removed `maximum-scale`/`user-scalable=no`,
  per WCAG 1.4.4/1.4.10) and added a `role="status"`/`aria-live` region for
  status toasts.
- Fixed the empty-state hint to show the correct database filename
  (`nata-sort-db.json`).
- Added **Prettier** (`pnpm format` / `pnpm format:check`, config in
  `.prettierrc`) and formatted the whole codebase.
- Full-codebase principle audit and cleanup:
  - **A11y**: fixed a broken folder-name `label`/`for` association, named the
    add-folder and progress-bar controls, made the folder logo decorative, and
    enabled Enter-to-submit for adding folders.
  - **Semantic**: removed invalid `<div>`-inside-`<p>` nesting in FolderManager
    and OperationLog; `ThemeProvider` now uses an `undefined` context default so
    the "used outside provider" guard is meaningful.
  - **Dead code / YAGNI**: removed the unused `removeStatus` store action,
    `isInitializedRef`, the write-only `PhotoFile.moved` field, speculative
    exports (`loadProjectState`, `ALL_EXTENSIONS`, …), and the now-unused
    `lodash.isempty` dependency.
  - **DRY/KISS**: extracted `StatRow` and a `getExtension` helper, consolidated
    MobileActionBar's duplicate index prop, and simplified trivial `useMemo`/
    `isEmpty` usages.
  - **Correctness**: fixed the `TRUST_PROXY` env parsing (`"false"` no longer
    enabled it), a `formatFileSize` out-of-bounds for ≥ 1 PB, an edge-swipe
    `touchStart === 0` guard, and dead `dark-*` utility classes that left the
    mobile bar with no background.

### Added

- **Filmstrip & grid view.** A scrollable thumbnail filmstrip under the viewer
  and a toggleable responsive grid for overview — both show sort status and the
  current photo, and lazily decode small **RAW previews** in the background.
- **Zoom & pan.** A desktop hover **loupe** magnifier over the image, plus
  pinch-to-zoom / drag-to-pan and double-tap-to-reset on touch.
- **Multi-select + batch sort.** Select photos (checkbox, shift-click range,
  "pilih belum disortir") and sort the whole selection into a folder at once —
  from the contextual bottom bar, the sidebar's Sortir button, or a folder's
  number shortcut; a batch is a single undoable unit.
- **Keyboard-shortcut help.** A `?` button in the navbar opens a dialog listing
  the shortcuts, rendered with the shadcn `Kbd` component (moved out of the
  sidebar tip).
- Detailed project documentation under [`docs/`](docs/): PRD, SPEC,
  ARCHITECTURE, DESIGN, TDD, UI-Design, PRINCIPLES, DEPLOYMENT, and SECURITY.

## [2.0.1] - 2026-06-14

### Fixed

- RAW preview no longer hangs on libraw worker errors ("n is not a function").
- Truncated/broken Sony ARW previews — the embedded JPEG is now extracted
  correctly (slice SOI→next-SOI and let the decoder find the EOI).

### Changed

- Phone single view: the photo fills the space left under its header and sits in the middle at any screen height (it used to hug the top on tall phones). The one-tap folder row above the action bar is a swipe carousel that snaps to each button, however many folders there are.
- Patch the libraw-wasm worker (reject on error) + 20s timeout + terminate the
  worker after each decode.
- Fall back to libraw `thumbnailData()` for RAW without an embedded JPEG.
- Re-encode previews to a bounded JPEG so cached previews aren't tens of MB.
- Bump libraw-wasm to ^1.4.0.

## [2.0.0] - 2026-06-14

> ⚠️ **Breaking:** database schema bumped to `2.0`; existing
> `nata-sort-db.json` files are reset on first open.

### Added

- Chronological ordering by capture date.
- Undo last sort (`Ctrl/Cmd+Z`) and jump to next unsorted (`U`).
- "All sorted" completion state.
- Installable PWA with offline support.
- Lazy, cached metadata extraction.
- Automatic image-preview retry on load failure.
- Filename-collision handling (no silent overwrites).
- Security headers + CSP and client-side URL normalization.
- Docker support (multi-stage build + nginx).
- React error boundary.

### Changed

- Phone single view: the photo fills the space left under its header and sits in the middle at any screen height (it used to hug the top on tall phones). The one-tap folder row above the action bar is a swipe carousel that snaps to each button, however many folders there are.
- Sort mappings keyed by file name instead of array index.
- Operation log is now fully serializable; database writes are atomic.
- RAW preview uses the largest embedded JPEG (libraw fallback).
- Broader metadata extraction and robust date parsing.
- Responsive metadata panel; mobile bar shows all folders.
- New page title and rewritten README; removed template assets and dead code.

### Fixed

- Sort state desync after cut + reload.
- Stale file handle and invalid source-delete path on cut.
- RAW decodes retrying forever; unrevoked object URLs (memory leak).
- Shortcuts firing while typing; first photo unsortable on mobile.
- `formatDate` on non-standard date strings; status-toast timing race.
- `removeFolder` leaving non-empty folders; duplicate/invalid folder names.
- Camera make/model duplication; broken HEIC and favicon references.

## [1.1.0] - 2025-05

### Added

- Video preview and video metadata (mediainfo.js).

### Changed

- Phone single view: the photo fills the space left under its header and sits in the middle at any screen height (it used to hug the top on tall phones). The one-tap folder row above the action bar is a swipe carousel that snaps to each button, however many folders there are.
- Migrated to shadcn/Radix components and a Zustand status store.

### Fixed

- Database no longer reset when reloading the project folder.
