# Changelog

All notable changes to this project are documented in this file.

## [Unreleased]

### Added

- Claude Code can control NATA through an MCP server (`mcp/`, run with `node mcp/server.ts`; the design system's "Fondasi/MCP"). Tools: `get_status`, `list_folders`, `list_photos` (unsorted, folder, minimum rating, label, flag), `set_marks`, `plan_sort`, `sort_photos`, `set_move_mode`, `create_folder`, `delete_folder`, `undo`; the resource `nata://project` and the prompts "Sort by rating" and "Separate rejected photos". Results are compact JSON with `limit` and `offset`. The server talks to the open tab over a WebSocket on `127.0.0.1` (default port 41174, only the NATA origins, one tab at a time), so the screen changes and the app's own undo applies. Without a tab, reading a project folder (`project_path`) and writing rating, label and flag to the shared catalog (catalog write rules, atomic rename) also work. Cut, deleting a sort folder and sorting more than 20 photos need the user's confirmation through MCP elicitation; a client that cannot ask, or a declined prompt, gets `DENIED`. Every call is appended to `.nata-sort-mcp-log.jsonl` in the project folder (last 1,000 lines).
- Settings > Claude Code (desktop only): the switch (off by default, nothing connects while off; the bridge code is only loaded when it is on), the connection status (Off, Waiting for Claude Code, Connected, Another tab is connected), the port, and a how-to line; info toasts "Claude Code connected" and "Claude Code disconnected".
- When the window comes back, NATA compares `.nata-sort-db.json`'s modification time with the last one it read or wrote. A change made outside NATA reloads the project in place (same photo and selection) with the info toast "Project updated outside NATA"; with a save in flight it shows the warning banner "Project changed outside NATA" (Reload / Keep mine) and saves nothing on its own meanwhile.
- The production CSP allows `ws://127.0.0.1:41174` and `ws://localhost:41174` in `connect-src` (firebase.json and the Dockerfile), for the Claude Code bridge only.
- README "Using with Claude Code"; SECURITY "Claude Code bridge (MCP)".
- Each sort folder is a collection in the shared catalog `.creative-suite.json` (id = the folder's id, members = the files in the folder: the copy in Copy mode, the moved file in Cut mode), so RONA can show the photos in a folder. A copy's new catalog entry takes the rating, label, flag and keywords of its original. Sorting, undo, adding and deleting a folder keep the collection in step; folders from before are written once on open. When another app renamed, deleted or changed a folder collection, NATA asks on open ("Changes from another app", required: closing it closes the project) and then renames the directory, removes the folder from its list (the directory stays), or copies / moves files in and out, never overwriting; a copy taken out is deleted only when its identical original (full hash) is at the root. The last collection NATA wrote is kept in `.nata-sort-db.json` (`collectionSnapshots`) to tell another app's changes from its own.
- Every icon-only control has a tooltip with its name and, where there is one, its shortcut: the ⋮ menus and the help button, dialog and sheet close (Esc), the thumbnail select check, folder and label colour swatches (labels with Shift + 6–9), the rating stars (Shift + 1–5), previous / next photo (← →), Settings (Ctrl/⌘ ,) and clear selection (Esc). A dialog's close button shows its tooltip on hover only, so the first Escape still closes the dialog.
- The loading splash has a thin indeterminate line under the mark, like RONA's.
- An open project has its own URL, `/project/<id>` (the folder's id in the recent list). A refresh stays in the project instead of going back to the start screen; if the browser dropped the folder access, a "Resume project" screen asks for it with one click. Back asks before closing the project and Forward reopens it. An unknown id or a bare `/project` goes to `/`.

- Filter bar above the grid (Grid) and the filmstrip (Single): Rating (minimum), Label (several), Flag, Unsorted, the count ("12 of 240") and Reset. Filters only narrow the view: arrows, folder shortcuts, `U` (next unsorted), Select all and the selection follow the photos in view, and a photo that leaves the filter because it was just marked stays until you move on. No match shows "No photos match" with "Reset filters". The filter is saved per project in localStorage and reset when another project opens; it is never written to the catalog. On a phone it is one scrollable row.
- A damaged shared catalog shows a danger banner, "Shared catalog is damaged", with one action: "Restore from backup" when `.creative-suite.json.bak` is valid, else "Start a new catalog". The damaged file is first copied to `.creative-suite.corrupt-<time>.json` (never deleted), then the catalog is restored or started and the open-time steps (reconcile, marks, folder collections) run again. A success toast follows, an error toast on failure; close hides the banner for the session.
- NATA follows the other apps while open: when the window becomes visible again it re-reads the catalog, reloads the marks, shows the required "Changes from another app" dialog when a folder collection changed, and one info toast "Catalog updated by {app}" when another app wrote a newer revision.
- Tests: unknown top-level, per-file and per-collection keys survive NATA's writes, and a newer-schema catalog and its `.bak` are never written (E2-9).
- Toasts have an `info` type (Info icon, expires like success).
- The catalog file entry may have `source: { path, fp, app }` (the file an export was made from, E3-5). The validator accepts it (and rejects one without `fp`), `mergeCatalog` merges it per field, NATA keeps it when it moves or copies a file, and a copy's new entry carries the `source` of its original. NATA does not show it.
- Large folders (E3-7): the grid and the filmstrip are virtualized (`@tanstack/react-virtual`), so a 2,000-photo folder keeps a bounded number of thumbnails in the DOM; keyboard navigation, selection, filter and scroll-to-current work as before. Preview object URLs are made when a photo is first shown and kept in a bounded LRU (400) instead of one per file at scan time. Fingerprinting new folder files runs 4 at a time.

### Fixed

- Opening a folder asks for read-write access in the picker (`id: "nata-project"`). On Chrome Android the picker granted read-only access, so the shared catalog could not be written and "Could not update the shared catalog" appeared.
- Never destroy other apps' content in a sort folder (E3-4): deleting a folder removes only NATA's files (copies are deleted, cut files go back to the project folder) and removes the directory only when it is then empty, else keeps it with an info toast ("Folder X still holds N other items, so it was kept on disk"); adding a folder with the name of an existing directory is refused ("A folder named X already exists in the project") instead of adopting it; renaming a folder that has subfolders (another app's rename) moves the whole tree.
- Moving a photo on Chrome for Android: `FileSystemHandle.move()` exists there but throws `InvalidStateError`, so a cut failed. `moveFileHandle` now falls back to copy-then-delete when `move()` throws (folder rename already did).

### Removed

- Dead code found by knip: the unused `embla-carousel-react` dependency, the unused Checkbox component and `KbdGroup`, the unused layouts barrel, and exports nothing imported.
- Select unsorted (desktop) and the "N selected / Clear" row above the progress bars; the count is in the status bar and the selection bars, Escape clears. On a phone, Show details moved from the top bar into the help (?) menu.
- Phones: the tool row above the progress bars (Select unsorted, Folders, Details); Sort opens the folders and Details is in the top bar.
- The second Single / Grid switch above the canvas (desktop and phone); the view is switched in the top bar on a desktop and in the bottom action bar on a phone.
- The NATA / RONA / KALA switch is gone from the top bar (design system TopBar: no app switch).

### Changed

- `removeFolder` and `undoLastOperation` resolve to whether they succeeded, and the sorter hook exposes `sortPhotosTo`, `setMarksOf` and `getRootHandle` for the bridge; the keyboard and click paths are unchanged.
- The MCP server's dependencies (`@modelcontextprotocol/sdk`, `ws`, `zod`) are dev dependencies: they are never in the app bundle.
- The read-only catalog notice is an info toast (it was a success toast) and a failed catalog write is an error toast. The damaged-catalog toast became the banner above.
- Every dependency upgraded to its latest release, including TypeScript 7.0 (the native compiler; `baseUrl` dropped from tsconfig, the `paths` are relative now), i18next 27 / react-i18next 18, vite-plugin-pwa 2, Playwright 1.65, jsdom 31, @testing-library/jest-dom 8 and @types/node 26. `glob` and `minimatch` (via workbox-build) are pinned to patched versions so `pnpm audit` stays clean. A knip check found no unused packages left.
- The dialog-close e2e test installs its observer before pressing Escape, so it no longer misses the fade on a busy machine.
- The project is TypeScript only: the check scripts (`scripts/*.ts`, run by Node directly) and the oxlint plugin (`oxlint/plugin.ts`) are typed and type-checked, and `theme-init` is `src/app/theme-init.ts`, compiled to the classic `/theme-init.js` by a small Vite plugin (dev and build) so it still runs before first paint under the CSP.
- The start screen's Open folder button has no folder icon (the folder tile above it already shows one).
- Phone single view: the photo fills the space left under its header and sits in the middle at any screen height (it used to hug the top on tall phones). The one-tap folder row above the action bar is a swipe carousel that snaps to each button, however many folders there are.
- Phone folders sheet: sits flush on the action bar (no gap) with no drop shadow, and the bar's Sort button now toggles it (a second tap closes it).

- Below 1080 px the details open and close from the help (?) menu (Show details / Hide details): a sheet on a phone, the floating right panel from 720 px. The details buttons on the canvas and the viewer toolbar are gone, and the shortcut legend shows only with the three-column layout (1080 px and up).
- The grid's selection bar floats over the bottom of the grid and stays put while it scrolls, instead of taking a band of its own under the grid. The shortcut legend is hidden on the phone layout (under 720 px) even with a keyboard.
- The phone's bottom action bar reads Previous, Sort, Grid, Next (Grid and Next swapped).
- Folder colours are rounded squares instead of small dots (14 px in the folder list). On a sorted photo the folder chip in the grid and in the filmstrip (with the name too, cut with an ellipsis) and the folder badge above the single photo are filled with the folder's colour, with the folder name inside (dark text on the dark theme's light colours, white on the light theme's; at least 4.5:1, checked by `check:contrast`).
- The catalog controls (rating, label, flag) moved from the photo info panel to their own Catalog section in the left panel, under the sort folders; on a phone they sit in the folders sheet. In the 240 px panel the flag segments size to their text and drop their icons.

### Added

- **Compact catalog chip on the phone filmstrip:** thumbnails of 48 px show one 16 px chip (10 px star with the rating, 6 px label dot, 10 px flag icon, words in the accessible name) instead of the full chips, so nothing is clipped.
- **Read-only reader of the other apps' project databases:** `src/shared/lib/project-db` has `readProjectDb(app, text)` and the database file names of NATA, RONA and KALA, following the design-system contract (E3-1). It never writes or locks anything and never throws; a unit test runs every design-system fixture. No UI uses it yet.
- **Rating, color label and flag (shared catalog):** Shift + 1 to 5 rate (the same key again clears, Shift + 0 clears), Shift + 6 to 9 set red, yellow, green or blue (purple is chosen in the Catalog section), P picks and X rejects (again to clear). Keys are matched by `KeyboardEvent.code`, so the numpad and any layout work; they act on the selected photos (else the current one), never while typing. Marks show at once on thumbnails and in a "Catalog" section of the left panel with three controls: clickable stars, a color picker ("No color" and the five colors) and a None / Picked / Rejected switch, the mouse and touch way to set them; marks are kept per catalog path, so a root file and a same-named file in a folder stay apart, and are written to `.creative-suite.json` so RONA reads them; the file is created when missing, and an entry is created only for a file that gets data. A read-only or damaged catalog disables the controls. P, X and Shift + digits can no longer be folder shortcuts; a folder that still has P or X loses that shortcut when the project opens (the folder stays) and one toast names it. The legend swaps "Next photo" for the rating keys; the shortcut guide lists all catalog keys.
- **The project database is never replaced without a backup:** if an unusable `.nata-sort-db.json` cannot be copied aside, or it comes from a newer major version of NATA, NATA leaves the file untouched, keeps working in memory and says once that progress will not be saved in that folder. Corrupt and older files are still copied aside and rebuilt as before.
- **Metadata follows the file:** a cut and its undo update the path in the shared catalog `.creative-suite.json`, and when a folder is opened, files that were renamed or moved outside NATA are found again by their fingerprint (SHA-256 of three 64 KB samples). A file that is gone is marked missing and keeps its metadata; when several files match, NATA asks which one it is. A damaged or newer catalog is only read, never written. The catalog is created the first time a file is moved or rated.
- **Catalog contract:** `src/shared/lib/catalog` holds `catalogStatus` and `mergeCatalog` for the shared `.creative-suite.json` v1; a unit test runs every design-system fixture.

### Changed

- Phone single view: the photo fills the space left under its header and sits in the middle at any screen height (it used to hug the top on tall phones). The one-tap folder row above the action bar is a swipe carousel that snaps to each button, however many folders there are.
- **Catalog chips follow the thumbnail's own width:** marks are always one row and never cover the selection mark; a thumbnail under 120 px wide (small grid, filmstrip) shows the compact chip, decided by a container query rather than the screen width. Colour swatches (catalog label, folder colour, accent) show the chosen one with the two rings only, no check mark.
- **Lint rule `nata/check-param-names`:** the JSDoc `@param` names must match the signature (the migrated `jsdoc/check-param-names`), in `oxlint/plugin.js` with valid and invalid tests.
- **Lint is oxlint:** ESLint and its plugins are removed. `pnpm lint` runs `oxlint --deny-warnings` with the rules listed in `.oxlintrc.json` (the same set the ESLint config used: TypeScript, React hooks and React Compiler rules, fast refresh, JSDoc, import boundaries). `jsdoc/require-jsdoc`, which oxlint does not ship, is the project rule `nata/require-jsdoc` in `oxlint/plugin.js`, with a valid and an invalid test. Disable comments are `oxlint-disable`.
- **Shared components, no duplicates:** the inline messages use one `Banner` (new `success` tone; the old `Alert` is removed), the colour circles of the folder palette and the accent picker are one `SwatchRadio` (the accent picker now shows the keyboard focus ring), the activity indicator uses `Spinner`, the toast's close button is a `Button`, and the two-tone focus ring is `focus-ring` / `focus-ring-inset` in `globals.css`. Behaviour, texts and aria are unchanged.
- **Token guard:** `pnpm check:tokens` fails when a file under `src/` gains a colour literal (hex, `rgb()`, `hsl()`, `oklch()`…); the baseline is `scripts/token-literals-baseline.json` (currently empty). `pnpm check` chains lint, typecheck and the `check:*` scripts.
- **Settings dialog:** the line under the "Settings" title is gone, as in the design system; only the vertical divider between the section list and the content remains.

### Restored

Features the design-system adjustments had removed or replaced are back, with the suite look:

- **Statistics** show the "ok" and "failed" operation tallies again, as key/value rows.
- **The error screen** has its "Reload" button next to "Try again".
- **Thumbnails (grid and filmstrip):** a click opens the photo again, and a check button at the top left selects
  it (on hover or focus, on touch screens, and always while selected). Ctrl or ⌘ + click toggles and
  Shift + click selects a range. The filmstrip can select again, from the single view.
- **Folder shortcut:** clicking the key badge of a folder records a new key again (its hint is the tooltip).
  Change shortcut in the ⋮ menu stays as a second way.
- **File info** lists ISO, shutter and aperture as three rows again.
- **One-tap sort on phones:** a row with one button per folder (colour dot, name, Copy or Move icon) sits above
  the ActionBar, or "Add a folder to start sorting" when there is none. The Sort button of the ActionBar stays.
- **The canvas tool row** has the Single/Grid switch, the selected count, Clear and (on phones) Folders back,
  where they were before; the top bar and the phone bar keep their copies.

### Changed

- Phone single view: the photo fills the space left under its header and sits in the middle at any screen height (it used to hug the top on tall phones). The one-tap folder row above the action bar is a swipe carousel that snaps to each button, however many folders there are.
- **The grid is flat.** It sits directly in the canvas column with 12 px of padding, without a bordered box around it.
- **The loading splash is just the mark.** The 48 px NATA mark on the page background, with no progress bar,
  and it fades out in 200 ms when the app is ready (at once with Reduce motion).
- **The shortcut legend hides only on touch-only screens** (it used to need a mouse), and its x button turns
  the "Show shortcut hints" setting off.
- **Sort folder rows follow the panel guide.** Each row is 40 px: a colour dot, the name, how many photos are in
  it, its key, and a ⋮ menu (Change shortcut, Change color, Delete, which still asks first). A click on the
  row sorts the photo you are viewing into it. A folder's colour can now be changed (it is only the dot).
  Undo and Unsorted sit side by side, the same width.
  Change color opens a small popover under the ⋮ button with the eight folder colours (arrow keys move,
  Escape closes).
- **Phones get the suite's ActionBar.** Under 720 px a bottom bar with Previous, Sort (the main action, it opens
  the folders sheet), Next and the Single/Grid switch replaces the folder buttons; with photos selected in
  the grid it becomes "N selected", a folder action and Cancel. Sorting into a folder is now Sort, then the
  folder's Sort button.
- **Statistics and the recent log follow the panel guide.** Statistics is the progress bar and Total, Sorted
  and Left rows (no tiles, no "ok" line); the log is up to three rows of an icon, a sentence and the time.
- **Selected photos get the suite's SelectionBar.** A pill floats at the bottom centre of the grid: "N selected",
  one action that opens the folders to copy or move the selection into, and a button that clears it
  (Escape too). The count and Clear in the toolbar are gone.
- **The viewer has the suite's CanvasToolbar.** One pill at the bottom right of the canvas: zoom out, the zoom
  percentage (pressing it goes back to the fitted photo), zoom in, fit to screen and, between 720 and 1079 px,
  a button that shows the details panel. It is hidden on phones, which pinch to zoom.
- **The canvas column follows the suite's AppShell.** The file name and its sort status and format badges sit in
  a 40 px head above the canvas instead of inside a bordered card, the canvas has no corners or outline, and
  the previous and next buttons are round tonal buttons at the edges for a fine pointer.
- **The workspace layout follows the width, as the suite's AppShell does.** From 1080 px: the folder panel, the
  canvas and the info panel. From 720 px: the folder panel and the canvas, with the info panel floating in
  from the right (no scrim; its toolbar button or Escape closes it). Below 720 px: the phone layout, where
  the panels are sheets. The status bar shows from 720 px, and a screen is no longer treated as a phone or a
  desktop by its pointer.
  The button that opens the info panel is an icon button ("Show details") with a tooltip.
- **View switch, top bar centre and filmstrip, adjusted.** After a pointer choice the Single | Grid switch gives the
  focus back to the page, so the arrow keys keep moving between photos; the switch sits in the space between
  the project name and the right group instead of over the bar; the filmstrip is a strip at the bottom of
  the canvas column, as wide as it, with a line above only.
- **The filmstrip follows the suite's Filmstrip.** It is 88 px high (64 px on phones) with 3:2 items that go to
  that photo on a click or tap; the photo being viewed has a 2 px accent outline. It no longer has check
  boxes or selects photos (that is the grid's job).
- **The side panels are flat.** Sort folders, Photo info, Recent log and Statistics are sections of a 240 px
  left and a 280 px right panel, separated by lines, instead of cards (the suite's PanelSection).
- **The workspace top bar follows the suite's TopBar.** Logo, the project name, then the Single | Grid
  switch centred on the bar (it moves into the editor's toolbar on phones and tablets), and on the right
  the activity indicator (narrow screens), Close project, the suite switcher, Help and Settings.
- **Help is a menu.** The help button opens a menu with Keyboard shortcuts (key ?) and About NATA; the settings
  button opens Settings on the tab used last, About at first.
- **Grid thumbnails select the way the suite's MediaThumbnail does.** A click selects only that photo, Ctrl or
  ⌘ adds or removes it, Shift selects a range, and a double click or Enter opens it. The checkbox in the
  corner is gone (the 2 px outline and the mark at the top right show the selection). The filmstrip still
  opens a photo on a click.
  On a touch screen a tap opens a photo, a long press starts selecting, and while something is selected a
  tap adds or removes it.
- **Failures are danger toasts only.** The activity indicator no longer has a failed state.
- **Thumbnails follow the suite's MediaThumbnail.** The picture sits on the canvas with 12 px corners, a 1 px
  outline (2 px accent when it is the current or a selected one) is drawn over it, the sort status is a dark
  chip at the bottom left, and in the grid the file name is under the picture.
- **Badges, empty screens and the update message follow the suite.** Badges have only the neutral and accent
  tones and status dots; empty and error screens show an icon, a title, one sentence and one button (the
  error pages keep one button each: Try again, Reload, Back to home); the "new version" message is the
  suite's Banner with a title and what reloading does.
- **The text field has the suite's Input form.** The Add folder field has its label above, a folder marker
  inside the box, the error under the box in the error colour, and the focus ring and error border on the
  whole box.
- **Deleting a folder uses the suite's ConfirmDialog.** Question, a sentence about what happens, then one row of
  actions: "Keep folder" on the left and "Delete folder" (danger, with a trash icon) on the right. Dialog
  actions are always one row now, also on phones.
- **Activity indicator moves to the status bar on desktop.** "Saved" and what is happening (saving, sorting,
  reading a folder) now sit at the left of the status bar, and the top bar no longer carries it with a
  project open on a wide screen; on narrower screens it stays in the top bar.
- **File info is a list.** The Photo info panel shows File and Camera groups of key and value rows
  (exposure is one row) instead of tiles, and an empty value reads "None".
- **The start screen's top bar follows the Launcher guide.** Two icon buttons on the right (Shortcuts and
  help, then Settings, which opens on About) replace the combined Help & settings button, and the suite
  switcher is only in the workspace's top bar. The recent-projects card has 12 px corners and the footer
  is one 12 px row, 16 px from the bottom.
  The left column lines up with the top of the frame (centred only when there are no recent projects), and
  each recent row has its open button and a separate small ⋮ menu button, with no arrow.
- **Settings follow the suite's SettingsDialog.** Appearance now reads Language (a select, with its hint),
  Theme (Light or Dark with icons), Accent color (three round swatches with a check, its hint below) and Reduce
  animations (a switch with its hint). The sections are ordered About, Appearance, Shortcuts, Changelog.
  The dialog is at most 720 px wide and its scrollbars are thin. The selected section in the list has a neutral background instead of the accent
  line, the content area is a fixed 408 px that scrolls on its own, and About lists the database format.
- **The start screen follows the redesigned Launcher.** Two equal columns once there is room (one on a
  phone): the logo, title and sentence with the recent projects on the left, and on the right a dashed
  frame holding the "Open folder" button and the drag hint. Pressing the frame around the button also
  opens the picker. Recent projects are now a card of full-width rows (the whole row opens the project;
  the ⋮ menu still removes it). The logo piece on the frame's corner is larger and ringed in the
  background colour.
  On a touch screen the frame has no folder tile, a solid outline and no drag hint, since a folder cannot be
  dragged there.
  The block now sits in the middle of the screen, at most 1000 px wide (the frame is half of it minus the
  gap), and the footer is pinned to the bottom of the screen in one row.
  The footer also has an "About" link that opens Settings on the About tab.
- **Shortcut guide in the suite's new form.** Settings > Shortcuts now groups the shortcuts (Sort, Navigate,
  Select photos, General) and lists only ones that work in NATA. The legend under the canvas gains a
  "All shortcuts" hint. Press `?` anywhere (outside a text field) to open the guide, or Ctrl/⌘+`,` to open
  Settings; `?` can no longer be given to a folder. The toast region now carries `data-position`
  (bottom centre on a phone, bottom right otherwise).
- **Follows the suite design guide** (`design-system/`, shared with RONA and KALA). Dark is the default
  and there are two themes, Dark and Light (`data-theme` on `<html>`; no "follow the system" option).
  Primary buttons are white on a darker teal fill, delete buttons white on crimson, and hover only
  applies to a mouse. Settings now offers an **Accent colour** (teal, ember or blue) and **Reduce motion**.
- **Reduce motion is an app setting**, not the device one. It stops slides and scales and keeps fades.
- **Fewer animations.** Anything you do by keyboard (sorting with 1-9, Space, U, arrows) no longer
  animates: no photo fade, filmstrip glide, badge pop or log slide. Opening and closing a project is
  quicker (200-360 ms) and fades.
- **Plainer wording.** Sentence case in English, "kamu" instead of "Anda" in Indonesian, no emoji,
  and the start action is **Open folder** (**Buka folder**).
- **Dialogs, tooltips and menus** are built on Base UI (new dependency `@base-ui/react`, about +53 KB
  gzip across the app's chunks). Tooltips have a tail, wait 300 ms on hover, appear at once on
  keyboard focus and flip to stay on screen. Menus and dialogs open from where they belong.
- **Folders no longer fill buttons with colour.** The batch bar, the phone action bar, thumbnails and
  the viewer show a small colour dot next to the folder name; the colours are a new palette that does
  not clash with the accent. Saved projects keep their folders and get the nearest new colour.
- **A selected photo** shows a small teal square in its top-right corner as well as its outline.
- **The main shortcuts are shown under the canvas** on desktop. Hide them with the X, or switch them
  back on in Settings > Appearance.
- **On a phone the folder panel docks** above the action bar instead of covering the screen, so the
  photo stays in view and the sort buttons keep working.
- **One button component.** Buttons come in six shapes (elevated, flat, tonal, outlined, text, plain),
  three colours and three sizes (32, 40 and 48 px; at least 44 px on a touch screen), with round icon
  buttons that carry their own tooltip. Inputs, tabs and the move-mode switch share the 40 px height.
- **Tabs and segmented controls** (theme, accent, language, Copy/Cut) are built on Base UI, with a line
  or highlight that slides to the chosen option.
- **A suite switcher** in the top bar links to RONA and KALA. They open in a new tab; pick the same
  project folder there.
- **A photo follows your finger** when you swipe on a phone, and snaps back if you do not go far enough.
- **Menus opened with the keyboard appear at once.** Settings loads when you first open it, so the
  first download is smaller.
- **Phones, tidier.** The folder panel is shorter (40% of the screen, 35% on a short one), the toolbar
  is icons only, toasts sit at the bottom above the action bar, and the shortcut legend and its setting
  only appear where there is a mouse.
- **A new start screen.** One title, one sentence, the recent projects, and one main action: a framed
  **Open folder** target with the logo's teal piece on its corner. You can also drag a project folder
  onto it. Everything rises in once; the top bar shows the open project's name.
- **Phones.** Taps no longer flash, controls do not select their text on a long press, the page no
  longer pulls to refresh behind the app, and toasts and sheets keep clear of the notch and home bar.

### Fixed

- Typing a folder name with an input method (Japanese, Chinese, Korean): the Enter that confirms a character candidate no longer adds the folder with a half-typed name.
- **Hover loupe shows the spot under the cursor:** when a photo does not fill the viewer (empty bands beside or above it), the loupe stretched it over the whole box and magnified the wrong place; it now measures the drawn photo, and over an empty band it hides.
- **Phone sheets have no empty band on top:** the info and folders sheets now start with one 44 px head row (the handle in the middle, close on the right, as in the design-system phone sheet head) instead of padding that pushed the handle and content down, and the first panel section in a sheet no longer draws a line under the handle.

- On a phone narrower than 480 px the activity indicator in the top bar is just its icon (check or spinner),
  with the full text as its name and tooltip, so it no longer crowds the project name.
- A focused text field shows one focus ring around its box, not a second one on the input inside it.
- On a phone the filmstrip has no visible scrollbar and sits right on top of the action bar, and the two tool
  buttons above the canvas (select unsorted, show details) are the same small text icon buttons.
- **An unreadable project file is no longer lost.** If `.nata-sort-db.json` is corrupt, in the wrong
  format or from an incompatible version, NATA used to rebuild the database over it. It now keeps the
  original next to it as `.nata-sort-db.unreadable-<time>.json` first and says so.
- On a phone, the start screen's footer is no longer covered by the "ready to work offline" toast: the
  toast sits at the bottom edge there (no action bar) and the Launcher leaves room beneath its footer.
- The install-dialog screenshots (`public/screenshots/`) show the current interface.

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
