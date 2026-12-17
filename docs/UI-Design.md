# NATA — UI / UX Design

> The visual and interaction layer: the **"Calm Light"** theme, tokens, layout, components and
> accessibility rules. It shares RONA's neutral palette, type, shape and motion; the **accent
> (teal), the mark and the screens are NATA's own**.
>
> Related: [DESIGN.md](DESIGN.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [SECURITY.md](SECURITY.md) · [PRINCIPLES.md](PRINCIPLES.md)
>
> **Migration target:** the suite guide in [`design-system/`](../design-system/README.md) (shared with RONA and
> KALA). This document describes what is implemented today; where the two differ, the guide is where NATA is
> heading. The guide is a synced copy: do not edit it in this repo.

## 1. Principles

1. **Content is the interface** — quiet chrome, hairline borders, no gradients, glow or blur on panels.
2. **Neutral means neutral** — chrome greys are pure (R = G = B). Dark is the default theme.
3. **One accent, used sparingly** — primary action, selection ring, progress, focus-adjacent state. Hover is grey, never accent.
4. **Readable for hours** — body 14 px, nothing below 12 px, tabular numbers for every figure, no monospace.
5. **Calm, fluid motion** — things ease in and ease out (dialogs, sheets and toasts animate on exit too); a photo never blinks to blank between steps; short fades and 2–4 % scale; only `opacity`/`transform` animate; reduced motion is honoured.
6. **Accessible and bilingual** — keyboard, ARIA, a visible focus ring, EN + ID copy that fits at +40 % length (English is the default).

## 2. Tokens

Defined once in [`src/app/styles/tokens.css`](../src/app/styles/tokens.css) (`data-theme` and `data-accent` on `<html>`, set before first paint by
`src/app/theme-init.ts`, which is served as a classic script) and mapped to Tailwind in `globals.css` (`@theme inline`). Components use tokens only.

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--bg` / `--canvas` | `#1C1C1C` / `#141414` | `#F3F3F3` / `#E6E6E6` | App background / main content well |
| `--surface-1/2/3` | `#232323` `#2C2C2C` `#363636` | `#FAFAFA` `#FFFFFF` `#EDEDED` | Panels · raised (cards, dialogs) · hover/wells |
| `--border` / `--border-strong` | `#3B3B3B` / `#7A7A7A` | `#DADADA` / `#8C8C8C` | Layout hairlines / control boundaries |
| `--fg` `--fg-muted` `--fg-subtle` | `#EDEDED` `#A8A8A8` `#939393` | `#1D1D1D` `#5A5A5A` `#646464` | Text |
| **`--accent`** | **`#14B8A6`** | **`#14B8A6`** | NATA teal (`--nata-accent`): lines, selection ring, progress |
| `--accent-fill` / `--on-accent` | `#0E8376` / `#FFFFFF` | `#0E8376` / `#FFFFFF` | Fill of the primary action and the text on it |
| `--accent-strong` | `#14B8A6` | `#137A6F` | Accent as text or a line on a surface (tabs indicator, ring) |
| `--accent-soft` | `#213B38` | `#D5EFED` | Selected segment/row, tonal buttons (text stays `--fg`) |
| `--success` `--warning` `--danger` | `#4CC38A` `#E5B04A` `#FF7A72` | `#1B7A4B` `#8A5A00` `#C2302A` | Status (on the icon, not the message) |
| `--brand-accent` | `#14B8A6` | `#14B8A6` | Logo only (never text) |
| `--folder-1` … `--folder-8` | `#E98AA7` `#D4B07A` `#B3BF6B` `#62B9C9` `#7FA6E8` `#9A93E6` `#CF8AD6` `#A9B0BA` | `#B3345F` `#8D6420` `#66721A` `#1A6F7E` `#2F5FB0` `#5148B5` `#8D3A98` `#5D6672` | Sort-folder colours (dots, chips); `--on-folder` is the text on them. `--folder-8` is the legacy neutral: still shown, no longer offered |
| `--label-red/yellow/green/blue/purple` | | | Catalogue label dots (never text). A custom label is its own `#rrggbb`, painted inline |

- **Type**: Inter Variable (400–700), body 14/20, label 13.5, caption 12 (minimum), `display` 28/34 (currently unused: the welcome screen shows the logo instead of a headline).
- **Shape**: radius 4 / 6 / 8 / 12 / 16 (`--radius-xs` to `--radius-xl`); `--shadow-e1` (popover, toast), `--shadow-e2` (dialog). Panels are flat. Control heights: `--control-sm` 32 px, `--control` 40 px, `--control-lg` 48 px, `--control-touch` 44 px. Layers: `--z-base` … `--z-toast`.
- **Motion**: `--dur-fast` 120 ms, `--dur-base` 180 ms, `--dur-slow` 280 ms; `--ease: cubic-bezier(.2,0,0,1)` for colour changes only, `--ease-out: cubic-bezier(.23,1,.32,1)` for entering and leaving, `--ease-in-out: cubic-bezier(.77,0,.175,1)` for movement on screen, `--ease-sheet: cubic-bezier(.32,.72,0,1)` for sheets; there is no ease-in. Press scales to 0.97. Slides and scales multiply by `--motion`, which "Reduce animations" sets to 0 (only fades remain). Entrance keyframes (`rise`, `fade-in`, `slide-in-left/right/bottom`, `welcome-out`, `toast-out`) live in `globals.css`.
- **Focus**: `box-shadow: 0 0 0 2px var(--focus-inner), 0 0 0 4px var(--focus-outer)` on `:focus-visible`, on every element.
- **Contrast**: `bun run check:contrast` recomputes the WCAG 2.2 pairs (text ≥ 4.5, UI ≥ 3) from `tokens.css` in both themes; `bun run check:tokens` fails on any hex/rgb/hsl/oklch literal in components (a ratcheting baseline, `scripts/token-literals-baseline.json`). The teal keeps ≥ 4.5:1 on `surface-1`, white/dark text ≥ 4.5:1 on top of it, and ≥ 3:1 on `canvas`, and sits ~180° away from `--danger` so a primary button never reads as destructive.

Folder colours are one of the seven presets `bg-folder-1` … `bg-folder-7`, or a custom colour stored as a canonical `#rrggbb` (the project file stays schema `"2.0"`). `bg-folder-8` is legacy: it is still read and shown, it is the neutral fallback for an unknown value, and it is no longer offered. Projects saved earlier hold Tailwind palette classes (`bg-red-500` …); on load each is mapped to the nearest current colour and a hex is made canonical (`normalizeFolderColor`), and the file is not rewritten until the next save. A preset is painted by its token class; a custom colour is painted by inline style only after a strict `#rrggbb` check (`folderPaint` in `src/shared/lib/paint.ts`), with black or white text, whichever reads better.

**Colour picker.** The custom cell (a rainbow ring) of the folder colour popover and of the Label row opens `ColorPicker` (`src/shared/components/ui/color-picker.tsx`, from the design system's `design-system/components/ColorPicker`): a 232 px card with a saturation/brightness area, a hue slider, a preview chip, a hex field (3 or 6 digits, with or without `#`) and an eyedropper where the browser has `EyeDropper`. The colour previews live and is committed once, on pointer release, Enter or an eyedropper result; Escape closes and keeps what was committed (it drops only the live preview). Keyboard: arrow keys move 1 unit, Shift+arrows 10. Controls are 44 px on touch. The Label row is None, five presets and the custom cell; the filter bar has a "Custom" chip that matches any custom label.

## 3. Layout

The layout follows the width, not the pointer: from 1080 px a left panel, the canvas and a right panel; from 720 px the left panel and the canvas, with the details panel floating in from the right when its button is pressed; below 720 px the phone layout, where the panels are sheets.

| Region | ≥ 1080 px | 720–1079 px | < 720 px |
| --- | --- | --- | --- |
| Top bar | 48 px: mark + project name · Single/Grid switch (centre) · close project · help/settings | same; the details panel opens from the help menu | same, without the switch (the action bar has it) |
| Left | 240 px folders panel (`nav`) | same | docked sheet above the action bar (opened by *Sort*) |
| Centre | canvas: progress, viewer / grid, filmstrip | same | one column |
| Right | 280 px details panel (`aside`): info, log, stats | floats over the canvas from the right, no scrim, Escape closes | bottom sheet (opened from the help menu) |
| Bottom | 24 px status bar: counts only (photos, left, selected) | same | 56 px action bar plus a one-tap row of tonal buttons, one per folder; a selection bar replaces it while photos are selected |

Each desktop panel scrolls on its own. Panels render in exactly one place (`useMediaQuery`), so ids and shortcut recording never double up.
Landmarks: `banner`, `navigation`, `main`, `complementary`; a skip link comes first, and a route change moves focus to `main`.

## 4. Components (`src/shared/components/ui/`)

Button (variants `elevated`, `flat`, `tonal`, `outlined` (default), `text`, `plain`; `color` `neutral | accent | danger`; sizes `small` 32 px, `regular` 40 px, `large` 48 px; `icon`, `block`), Input, Select, Tabs, SegmentedControl, Badge, Banner, Dialog (`side="center" | "left" | "bottom" | "dock"`), DropdownMenu, Tooltip, Switch, Progress, Kbd, EmptyState, Spinner, ScrollArea, Accordion, ConfirmDialog, ActionBar, CanvasToolbar, SelectionBar, SelectionMark, PanelSection, SwatchPicker, SwatchRadio, ColorPicker, CatalogMarks and ShortcutHelp (all in `src/shared/components/ui/`). Dialog, DropdownMenu, Select, Switch, Tabs, Tooltip and SegmentedControl are built on Base UI (`@base-ui/react`); the rest are small in-house components. Controls are 32 / 40 / 48 px with a mouse and at least 44 px on touch via `pointer-coarse:`. Feedback components (`ActivityIndicator`, `StatusIndicator`, `UpdateBanner`) are in `src/shared/components/feedback/`.
Activity indicator (`ActivityIndicator`, top bar left of the Filter button): spinner while reading or saving, green check when saved, red cross when failed, next to the message ("Moving x…", "x done", idle "Saved"). Desktop always shows the message; phones keep the icon and show the message only while there is one (a success clears after 3 s), and the top bar wordmark slides up and fades out meanwhile to make room (it returns when the message clears). A failure stays until clicked or until the next operation starts. Sort, undo, save and project-reading messages (status icon `file`/`db`) use it instead of toasts.

**Project menu and Filter (top bar).** With a project open the mark and the project name (with a small chevron) are one button that opens a menu: Rename project… (a one-field dialog; the recent list and the bar show the new name, the folder on disk keeps its own), Switch project › (the other recent projects, up to eight; choosing one closes this project and opens that one) and Close project. The Close project button is gone; in its place is the Filter button (see FR-CAT-4).

Toasts (`StatusIndicator`, everything else: folder validation, folder created/deleted, shortcut changes, recents): bottom-right (top-centre on phones), two live regions (polite, assertive for errors), never take focus, pause on hover/focus, errors stay until dismissed, a duplicate is shown once.
Destructive or leave-the-page confirmations are in-app dialogs, never `window.confirm`: deleting a sort folder (which deletes its files from disk) and leaving the workspace both ask first, with the safe choice focused. A dialog may open from inside a sheet; closing it leaves the sheet open.
A rejected folder name is explained under its field (`aria-invalid`, `aria-describedby`) and stays in the field; it is not also sent as a toast. On a phone the toasts sit bottom-centre above the action bar; from 768 px they are bottom-right (`md:bottom-24`), and from 1024 px (`lg:bottom-10`) they sit above the status bar.
With no sort folder yet, the phone one-tap row shows a hint and one button, *Add a folder*, that opens the folders sheet.

## 5. Brand

The mark is a tile with one corner open and a teal piece about to drop into it ("every photo finds its place", from *menata*, to put in order): solid fills on a 256-unit canvas, the tile in ink/paper (`currentColor`), the piece in `--brand-accent`.
The wordmark is a custom lowercase "nata" built as outlines (no font). Both live in `src/shared/components/brand/NataMark.tsx` (`NataMark`, `NataWordmark`); the top bar shows the mark (24 px) as a link home beside the project name, with a screen-reader-only "NATA" heading, and the start screen pairs mark and wordmark.
App icons are an ink `#111111` tile (22 % radius) with the mark: `public/icon.png` (512 px) and `public/pwa-{192x192,512x512}.png`; the maskable icon `public/pwa-maskable-512x512.png` is full-bleed with the mark inside the 80 % safe zone; `public/favicon.svg` enlarges the mark in the tile so the piece survives 16 px. `public/screenshots/` holds the install-dialog images the PWA manifest lists (two wide, two narrow; demo photos, not real ones); the browser fetches them for the install prompt, the app never loads them, and the service worker does not precache them.
Kit, colours and usage rules: [`docs/brand/`](brand/README.md).

**Boot screen.** While the app loads, the NATA mark sits over an indeterminate linear bar (teal, sliding). `index.html` carries a static copy with its own inline `<style>` (the CSP allows inline styles, not scripts) so it paints before the bundle; it fades in after 120 ms, so a warm load that mounts sooner never shows it. `BootSplash` (`shared/components/brand`) renders the same markup as the route `HydrateFallback` (`RouteLoading`), without the delay, so the handoff does not blink; when the app is ready it fades out in 200 ms (skipped under "Reduce animations"). The `.boot*` rules live only in `index.html`. Under reduced motion the bar pulses instead of sliding.

**Motion patterns.** Dialogs, drawers and sheets animate out as well as in (CSS transitions on Base UI's `data-starting-style` / `data-ending-style`, which keep the popup mounted until the exit has finished). Toasts slide in and out. The viewer keeps the previous photo on screen, with a delayed "Loading…" chip, until the next one is decoded, then fades it in over the old one; thumbnails fade in on load. Opening a project fades the start screen away (it stays mounted but inert for 200 ms, `welcome-out`) while the side panels slide in from their edges and the canvas rises. Closing it fades the workspace out for 200 ms before the project closes, with the workspace inert meanwhile. A sort pops the result badge; new folder rows and log entries rise in; Single and Grid fade in on switch; the filmstrip glides to the current photo when stepping.

## 6. Accessibility floor (WCAG 2.2 AA)

Two-tone focus ring everywhere; colour never carries meaning alone (state = icon/dot + word); targets ≥ 24 px (44 px on touch); every drag has a non-drag alternative;
`prefers-reduced-motion` zeroes the duration tokens and stops loops (loading spinners become a slow opacity pulse so "working" stays visible); `<html lang>` follows the UI language (`index.html` starts as `en`); the viewport allows zoom.
The Settings dialog (Appearance tab) has the theme, language, "Reduce animations" and an accent picker (NATA, RONA or KALA colour; the table above lists NATA's default teal).

## 7. Voice

English: "you", short and calm. Indonesian: **"kamu"** (not "Anda"), warm everyday words, no slang. Errors say what happened and what to do next. Strings live in `locales/{en,id}.json` next to the code that uses them.
