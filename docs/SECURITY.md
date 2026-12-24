# Security Policy & Audit

How NATA is secured, the results of a full security audit, and how to report a vulnerability.

Version 2.12.0 · Last updated 2026-12-24 · Status: Living document

> **Guiding principles.** This document and the codebase follow six code principles — **Clean Code**, **YAGNI**, **DRY**, **KISS**, **Semantic** naming/HTML, and **A11y** (accessibility). The security posture favors the smallest attack surface and least privilege (KISS/YAGNI), one canonical header definition mirrored across deployment targets (DRY), and clear, auditable controls (Clean Code). Full definitions: **[PRINCIPLES.md](PRINCIPLES.md)**.

---

## 1. TL;DR

- **NATA has no backend.** Every file is opened, decoded, and sorted **locally in the browser** via the [File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API). Nothing is uploaded; there is no telemetry and no network egress (enforced by `connect-src 'self'`, plus one opt-in loopback WebSocket for an AI agent through the MCP bridge, below).
- **Dependency tree is clean.** After this audit `bun audit` reports **"No known vulnerabilities found"** for both the full tree and the production (`--prod`) tree. The production container ships no Node and no npm packages: only nginx plus the static build.
- **The AI-agent bridge is opt-in and local.** Off by default; when on, one loopback WebSocket, an `Origin` allow-list, one tab, one call at a time, 2 MiB message limit, human confirmation (MCP elicitation) for destructive actions, and an audit log in the project folder (§ AI agent bridge).
- **Deployment is hardened.** A single container runs an unprivileged nginx (config embedded in the `Dockerfile`) as a **non-root** user with a **read-only** root filesystem, **all Linux capabilities dropped**, and `no-new-privileges`.
- **World-class HTTP headers**, including a strict Content-Security-Policy, cross-origin isolation (COOP + COEP + CORP), HSTS, and a deny-by-default Permissions-Policy.

---

## 2. Reporting a vulnerability

Please report security issues **privately** — do not open a public GitHub issue.

- **Preferred:** open a private advisory at
  <https://github.com/frama21/nata-sort/security/advisories/new>.
- A machine-readable contact is published per [RFC 9116](https://www.rfc-editor.org/rfc/rfc9116) at
  [`/.well-known/security.txt`](../public/.well-known/security.txt).

We aim to acknowledge reports within a few days. Because the app is fully client-side and self-hostable, most fixes ship as a new build/image that operators pull.

---

## 3. Security model

NATA is a **local-first, zero-backend** single-page app. Its security model follows from that:

| Property | Consequence |
| --- | --- |
| No server-side application logic | No server-side injection, SSRF, auth, or session surface. |
| No network egress at runtime | A compromised page cannot exfiltrate the user's files — `connect-src 'self'` blocks it. |
| Explicit, user-granted file access | The app only touches the folder the user picks in the OS dialog, and only after an explicit gesture. |
| State stored beside the user's data | Project state lives in `.nata-sort-db.json` **inside the chosen folder** — never in a cloud or shared store. |
| Recent projects stay in the browser | The start screen's recent list (name, photo count, last update, directory handle) is kept in this browser's IndexedDB (`nata-recent-projects`, capped at 30). Handles are never written to the project DB, never leave the device, and are re-validated on read. Reopening one re-asks the browser for folder access; "Remove from recent" deletes only the list entry. |

The remaining attack surface is the classic client-side one: malicious **media files** or a malicious **`.nata-sort-db.json`** trying to crash/DoS the tab or pollute app state, cross-site attacks against the served page (XSS, clickjacking, framing), and supply-chain risk in dependencies. Each is addressed below.

### Trust boundaries

```mermaid
flowchart LR
  subgraph Untrusted
    IMG[Image / video / RAW / HEIC / TIFF / JPEG 2000 / JPEG XL bytes]
    DB[.nata-sort-db.json]
    NET[The wider web]
  end
  subgraph Browser["Browser origin (sandboxed, cross-origin isolated)"]
    APP[NATA SPA]
  end
  subgraph Local["Local filesystem (user-granted handle)"]
    FS[(Chosen folder)]
  end
  IMG -->|header-only parse, bounded decode| APP
  DB -->|validated + sanitized| APP
  APP -->|explicit copy/move only| FS
  NET -. blocked by CSP connect-src 'self' .-> APP
```

---

## 4. Security controls

### 4.1 Content-Security-Policy

Set by the nginx config embedded in the [`Dockerfile`](../Dockerfile) (`add_header ... always`), and verified on live responses:

```
default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none';
form-action 'self'; img-src 'self' blob: data:; media-src 'self' blob:;
font-src 'self' data:; style-src 'self' 'unsafe-inline';
script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:;
connect-src 'self' blob: data: ws://127.0.0.1:41174 ws://localhost:41174; manifest-src 'self'; upgrade-insecure-requests
```

| Directive | Value | Why |
| --- | --- | --- |
| `default-src` | `'self'` | Deny-by-default for anything not called out below. |
| `script-src` | `'self' 'wasm-unsafe-eval'` | **No** `'unsafe-inline'`/`'unsafe-eval'`. `'wasm-unsafe-eval'` is the minimum needed to compile the WebAssembly decoding engines. Their glue code is built without `eval` and `new Function` (see §4.4). |
| `style-src` | `'self' 'unsafe-inline'` | Required by Tailwind v4 / runtime-injected styles (e.g. the viewer's inline transforms). See [accepted risks](#8-accepted-risks--known-limitations). |
| `img-src` / `media-src` | `'self' blob: data:` / `'self' blob:` | Previews are locally generated `blob:`/`data:` URLs. |
| `worker-src` | `'self' blob:` | The decoding engines and the image and video decoders run in Web Workers. |
| `connect-src` | `'self' blob: data: ws://127.0.0.1:41174 ws://localhost:41174` | **No remote hosts** — the app never phones home. The two `ws://` entries are the optional AI-agent (MCP) bridge to the MCP server on this computer (see below); the app opens no connection unless the user turns it on in Settings. |
| `object-src` | `'none'` | No plugins/embeds. |
| `base-uri` | `'self'` | Blocks `<base>` tag hijacking. |
| `frame-ancestors` | `'none'` | Anti-clickjacking (belt-and-suspenders with `X-Frame-Options`). |
| `form-action` | `'self'` | No off-origin form posts. |
| `upgrade-insecure-requests` | — | Upgrades any stray `http:` subresource to `https:`. |

### 4.2 HTTP response headers

All responses carry the full header set (verified live):

| Header | Value |
| --- | --- |
| `Content-Security-Policy` | see §4.1 |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Embedder-Policy` | `require-corp` |
| `Cross-Origin-Resource-Policy` | `same-origin` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` |
| `Referrer-Policy` | `no-referrer` |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `X-Permitted-Cross-Domain-Policies` | `none` |
| `X-DNS-Prefetch-Control` | `off` |
| `X-Download-Options` | `noopen` |
| `Origin-Agent-Cluster` | `?1` |
| `X-XSS-Protection` | `0` (legacy, buggy auditor intentionally disabled) |
| `Permissions-Policy` | deny-all except `fullscreen=(self)`, `picture-in-picture=(self)` |

`Permissions-Policy` explicitly denies `accelerometer`, `autoplay`, `browsing-topics`, `camera`, `display-capture`, `encrypted-media`, `geolocation`, `gyroscope`, `interest-cohort`, `magnetometer`, `microphone`, `midi`, `payment`, `publickey-credentials-get`, `screen-wake-lock`, `serial`, `sync-xhr`, `usb`, and `xr-spatial-tracking`.

### 4.3 Cross-origin isolation

`COOP: same-origin` + `COEP: require-corp` place the document in a **cross-origin isolated** context: the tab is process-isolated, cross-origin data cannot leak into it, and `SharedArrayBuffer` / high-resolution timers are available to the WASM decoders. `CORP: same-origin` on every response satisfies COEP for our (entirely same-origin) subresources.

### 4.4 Client-side hardening

| Control | Where | What it does |
| --- | --- | --- |
| **Untrusted-DB sanitization** | [`db-state.helpers.ts`](../src/core/db/helpers/db-state.helpers.ts) `isValidState`/`sanitizeState`/`safeRecord`, loaded by [`db-file.service.ts`](../src/core/db/services/db-file.service.ts) `loadProjectState` (engine code in `src/core`, shared by the tab and the MCP server without a tab) | On load, the DB's object maps are copied into **null-prototype** objects with `__proto__`/`constructor`/`prototype` keys dropped (prototype-pollution guard); collection sizes are bounded (100 000 mappings / metadata entries, 1 000 folders, 50 operations); folders with an implausible name (empty, over 255 characters, `.`/`..`, a path separator or control character) are dropped; `moveMode`/`currentIndex` are coerced to safe defaults. An unusable file is copied aside before a fresh database replaces it, and a database from a newer major version is never overwritten (the folder is marked read-only for the session in [`db-session.store.ts`](../src/core/db/stores/db-session.store.ts)). Every write to the file goes through one serialized queue (`enqueue`/`writeChain`), so concurrent writes cannot drop each other's updates. |
| **Folder-name validation** | [`folder-name.helpers.ts`](../src/core/folders/helpers/folder-name.helpers.ts) `validateFolderName` | Defense-in-depth over the File System Access API's own rejection of path segments: blocks path separators, Windows-reserved punctuation, ASCII control chars, `.`/`..`, reserved device names (`CON`, `NUL`, `COM1`…), trailing dot/space, and names > 200 chars. |
| **Header-only, bounded decoding** | [`metadata.service.ts`](../src/core/media/services/metadata.service.ts), [`raw-decoder.ts`](../src/app/platform/raw-decoder.ts), [`raw-embedded.ts`](../src/app/platform/raw-embedded.ts), [`worker-pool.ts`](../src/app/platform/worker-pool.ts) | Images are parsed from the first **2 MB** only; a RAW's embedded JPEG candidates are capped at **40 MB** each and ranked by the size in their own header, so only the winner is decoded; previews are re-encoded to **≤ 2048 px** (**4096 px** on zoom, thumbnails **512 px**) in a pool of at most 3 + 2 workers, with a main-thread fallback; the LibRaw sensor decode is skipped above **80 MB** (reading only the sensor size: **256 MB**), times out after **20 s**, and its worker is disposed. This bounds the DoS impact of a hostile file. |
| **Image decoders** | [`image-decoder.ts`](../src/app/platform/image-decoder.ts), [`decoded-image.ts`](../src/app/platform/decoded-image.ts), [`dng-tiff.ts`](../src/app/platform/dng-tiff.ts) | HEIC, TIFF, JPEG 2000 and JPEG XL run in at most two workers (HEIC is read by a bounds-checked HEIF reader, `heif-*.ts`), loaded only when such a file is met. Files over **1 GB** are not read, a header claiming over **200 megapixels** is refused before pixel memory is allocated, and a decode over **30 s** ends its worker. Layouts that would come out wrong are refused. A DNG that is expanded first is parsed with bounds-checked offsets and counts, at most **1 GB** of raw samples, in a worker with a **30 s** limit. |
| **Video engine** | [`video-info.ts`](../src/app/platform/video-info.ts), [`video-player.ts`](../src/app/platform/video-player.ts), [`scripts/engines/video`](../scripts/engines/video) | FFmpeg (free codecs only) runs only in workers, reads the file in slices, has no network or filesystem support compiled in, and refuses pictures over **100 megapixels**. Facts and thumbnails: **20 s**; playback ends after **30 s** of silence; the browser's own thumbnail frame: **10 s**. Workers, `VideoFrame`s and the audio context are closed with the player. |
| **Engines built from pinned sources** | [`scripts/engines/`](../scripts/engines), [`app/platform/engines/`](../src/app/platform/engines) | Versions, commits or checksums and the Docker images are pinned. No `eval` or `new Function`; the engines are same-origin files and the CSP is unchanged. The VC-5 and LibRaw recipes carry local fixes for bad input. The LGPL libraries (LibRaw, FFmpeg) are separate files that can be rebuilt and replaced with their recipe; `NOTICE` and `THIRD-PARTY-LICENSES.md` carry their licenses. `bun audit` does not see these libraries: watch their upstream security releases and bump the recipe. |
| **Patched image parser** | `exifreader ^4.56.0` (fixed since 4.39.0) | Fixes two DoS advisories in the EXIF parser that runs on untrusted images (see §5). |
| **Output escaping** | React | All metadata and user text render through React's JSX escaping — no `dangerouslySetInnerHTML`, no `innerHTML`, no `eval` anywhere in `src/`. |
| **Custom colours** | [`color.helpers.ts`](../src/core/project/helpers/color.helpers.ts) `isHexColor`/`parseHex`, [`paint.ts`](../src/shared/lib/paint.ts) `folderPaint`, [`folder-color.helpers.ts`](../src/core/project/helpers/folder-color.helpers.ts) `normalizeFolderColor`, [`catalog.helpers.ts`](../src/core/catalog/helpers/catalog.helpers.ts) `isLabelColor` | A custom folder or label colour is stored only as canonical `#rrggbb` (strict regex `^#[0-9a-f]{6}$`). Typed text is parsed by `parseHex`; a folder colour read from the project DB goes through `normalizeFolderColor` (anything unknown becomes the neutral `bg-folder-8`), a label read from the catalog must pass `isLabelColor` (a preset or a canonical hex) as part of the catalog's own validation, and an MCP `set_marks` label that is not a preset, `none` or a lowercase `#rrggbb` is refused. Only a validated hex reaches inline `style` (the one place a colour is painted that is not a token class); it is never interpolated into CSS or markup unvalidated. |
| **SVG safety** | [`ContentViewer.tsx`](../src/features/viewer/components/ContentViewer/ContentViewer.tsx) | SVGs render via `<img src="blob:…">`; scripts embedded in an SVG **do not execute** in the `<img>` context. |
| **Engine without a browser** | [`src/core`](../src/core) | The engine has no DOM, no React and no network: it reaches the disk only through the `FolderPort` it is handed, so its file access is the one folder the user granted. `scripts/check-architecture.ts`, `scripts/check-structure.ts` (no UI packages in the pure layers, imports only through each engine's door) and `tsconfig.core.json` (no DOM lib) keep browser globals out of it. |
| **Never overwrite, undoable** | [`file-ops.service.ts`](../src/core/files/services/file-ops.service.ts) `getUniqueFileName`/`applyAssign`/`clearSortFolder`, [`undo.service.ts`](../src/core/session/services/undo.service.ts) | Every copy, move and restore picks a free name (`name_1`, `name_2`, …) instead of overwriting; **Copy** is the default mode; a sort (single or batch) is one undo entry (last 20), and removing a sort folder deletes only the copies NATA made and moves cut files back, never touching other files. Only `.nata-sort-db.json`, the shared catalog and the audit log are rewritten on purpose. |
| **No secrets, no cookies** | — | The app stores no credentials and sets no cookies; there is nothing to steal via XSS beyond what the user already granted. |
| **Blob-URL lifecycle** | [`session.service.ts`](../src/core/session/services/session.service.ts) events, [`useSessionFacade.ts`](../src/app/binding/useSessionFacade.ts), [`photo-url.ts`](../src/shared/lib/photo-url.ts) | The engine never creates object URLs; it tells the app when one is no longer used (`photoUrlDropped`, `photoUrlsCleared`, `urlRevoked`) and the app revokes it, on close, on reload and on unmount, to prevent memory leaks. |
| **Handle-free operation log** | [`project.types.ts`](../src/core/project/types/project.types.ts) | `SortOperation` intentionally stores no file handles, so the persisted log cannot smuggle live capabilities. |

---

## 5. Dependency & supply-chain security

### Audit results

| | Before | After |
| --- | --- | --- |
| `pnpm audit --prod` (since 2026-12-03: `bun audit --prod`) | 1 high + several moderate (exifreader, shadcn tree) | **No known vulnerabilities found** |
| `pnpm audit` (incl. dev; now `bun audit`) | 15 (2 high, 12 moderate, 1 low) | **No known vulnerabilities found** |
| Production image deps | full frontend tree via nginx image | no npm packages (nginx + static build only) |

### Findings & remediation

| # | Severity | Finding | Fix |
| --- | --- | --- | --- |
| 1 | **High** + Moderate | `exifreader` DoS via crafted ICC `mluc` tag ([GHSA-h64w-w9pr-82m4](https://github.com/advisories/GHSA-h64w-w9pr-82m4)) and unbounded metadata decompression ([GHSA-rr89-w3h9-m66j](https://github.com/advisories/GHSA-rr89-w3h9-m66j)). ExifReader parses **untrusted user images**, so this was the most material finding. | Bump `exifreader` `^4.38.1 → ^4.41.0` (patched ≥ 4.39.0). |
| 2 | Supply-chain | The `shadcn` **CLI** was listed under `dependencies`, pulling a large server-side tree (`hono`, `qs`, `js-yaml`, `@babel/core`, `@modelcontextprotocol/sdk`) into the **production** dependency graph. None of it ships in the browser bundle. | Move `shadcn` to `devDependencies` (since then removed from the project entirely; was needed at build time for the `shadcn/tailwind.css` import in `globals.css`). |
| 3 | Moderate/Low | Remaining **dev/build-only** transitive advisories (`hono`, `qs`, `js-yaml`, `@babel/core`, `vite` dev-server `fs.deny` bypass, `launch-editor`, `brace-expansion`, and from `vite-plugin-pwa` 2 → `workbox-build`: `glob` < 14.0.2 and `minimatch` < 11.0.1; later `minimatch` 11.0.6–11.0.9, [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w), now pinned to ≥ 11.0.10). | Pin patched versions via `pnpm.overrides` (since 2026-12-03: `overrides` in `package.json`, bun; today `@babel/core`, `vite`, `brace-expansion`, `glob`, `minimatch`, `cross-spawn` and `hono` ≥ 4.13.26) and keep `vite` current (now `^8.4.0`). |
| 4 | Hardening | Prototype-pollution / unbounded-memory risk when reading `.nata-sort-db.json`. | `sanitizeState`/`safeRecord` (see §4.4). |
| 5 | Hardening | Folder-name input only blocked a few characters. | `validateFolderName` (see §4.4). |
| 6 | Hardening | nginx image shipped the whole toolchain and ran as root. | Minimal non-root nginx runtime + hardened compose (see §6). |

> **Production vs. development:** the only reason any advisory ever appeared in the tree is the `shadcn` CLI, which is a **build-time-only** dev dependency. It is never installed into the production image and never reaches a browser. The `overrides` in [`package.json`](../package.json) keep even the dev tree green. Today's production dependencies are the 17 packages listed under `dependencies` (UI, i18n, EXIF, geotiff); the decoding engines are vendored builds, not packages (see §4.4); the MCP server's `ws`, the MCP SDK, `zod`, Playwright, happy-dom and the other test and build tools are `devDependencies`, and `ws` reaches users only inside the packed MCP package (see the bridge section).

### Reproduce

```bash
bun install
bun audit             # full tree  → No known vulnerabilities found
bun audit --prod      # prod only  → No known vulnerabilities found
```

---

## 6. Deployment & container hardening

The app deploys as **one container** via `docker compose` — no separate reverse proxy required (see [`Dockerfile`](../Dockerfile), which also holds the nginx config, and [`docker-compose.yml`](../docker-compose.yml)).

**Image (`Dockerfile`)**

- Two stages: (1) build the SPA on `oven/bun:1.5.0-alpine` (bun only, no Node anywhere in the image chain, thrown away); (2) `nginxinc/nginx-unprivileged:alpine` containing **only** the nginx config and the static `dist`.
- Runs as the unprivileged `nginx` user (no root), listening on `8080`.
- No build toolchain and no frontend dependencies in the final image.
- `HEALTHCHECK` uses BusyBox `wget --spider` against `/healthz`.

**Runtime (`docker-compose.yml`)**

| Hardening | Setting |
| --- | --- |
| Immutable root FS | `read_only: true` (+ a 16 MB `tmpfs` at `/tmp`, the only writable path) |
| No privilege escalation | `security_opt: [no-new-privileges:true]` |
| Least privilege | `cap_drop: [ALL]` (nginx on port 8080 needs no Linux capabilities) |
| Resource caps | `deploy.resources.limits`: 1 CPU / 128 MB (reservation 32 MB) |
| Log rotation | `json-file` driver, `10m × 3` |
| Self-healing | `healthcheck` + `restart: unless-stopped` |

**Dev-only services (`docker-compose.yml`, profile `development`).** A plain `docker compose up` starts only `web`. The SonarQube analysis (`sonarqube`, `sonar-scanner`, `sonarqube-mcp`) starts only with `--profile development` (`bun run sonar:setup`, `bun run sonar`). Their published ports are bound to the loopback address only: `127.0.0.1:${SONARQUBE_PORT:-9000}` and `127.0.0.1:${SONARQUBE_MCP_PORT:-8081}` (the MCP container listens on `0.0.0.0` inside its own network namespace, but Docker publishes it on `127.0.0.1` alone), so nothing is reachable from the network. The admin password is generated randomly and the scan token is a user token; both live in the git-ignored `sonarqube/.env` (and the token also in the git-ignored root `.env` for the MCP service); `.dockerignore` keeps `sonarqube/` and `.env*` out of the production build context. The scanner container runs as the host user and mounts the repository. The client setup the README documents is read-only (`SONARQUBE_READ_ONLY`) and keeps the token in the developer's own user config, never in the repository. The production image contains none of this.

**The nginx config (in the `Dockerfile`)** sets all headers from §4 once at server level (a `location` that re-declares `add_header` would drop them, so none does; `Cache-Control` comes from a `$cache_control` map), accepts only `GET`/`HEAD` (`405` otherwise), serves hashed `/assets/*` immutably and everything else with `no-cache`, emits correct `application/wasm` / `application/manifest+json` MIME types, and returns real `404`s for missing assets (never HTML-as-JS). Responses are gzip-compressed.

### TLS

HSTS is always sent but only honoured by browsers over HTTPS. For a public deployment, terminate TLS at your platform edge (Cloudflare, a cloud load balancer, or an existing Caddy/Traefik) and forward to the container.

---

## 7. Verification checklist

- [x] `bun audit` and `bun audit --prod` → **clean**.
- [x] `bun run build` (typecheck + bundle) → **passes**.
- [x] `bun run lint` → **clean** (oxlint with warnings denied, including the project rules).
- [x] `bun run check:architecture`, `bun run check:structure` → **pass** (layer rules, engine doors, no UI packages in the engine, tests only under `tests/`).
- [x] Last full test run: 1,766 tests on 2026-12-24; 100% line coverage in all 8 areas (`bun run check:coverage`).
- [x] `bun run sonar` (SonarQube, dev profile) → **0 issues**.
- [x] Live header check on `/`, `/assets/*`, `/manifest.webmanifest`, `/.well-known/security.txt` → CSP + all headers present; WASM served as `application/wasm`; immutable vs `no-cache` correct.
- [x] `POST /` → `405`; missing `/assets/x.js` → `404`; unknown route → SPA shell.
- [x] `SIGTERM` → graceful shutdown.

Quick header check:

```bash
docker compose up -d --build
curl -sSD - http://localhost:8080/ -o /dev/null
```

---

## 8. Accepted risks & known limitations

- **`style-src 'unsafe-inline'`** — required by Tailwind v4 / runtime-injected styles. The residual risk (CSS injection) is low given React output-escaping and the absence of any HTML-injection sink; a nonce-based style policy is impractical with this component stack.
- **HSTS requires HTTPS** — the container speaks HTTP; the header is inert unless TLS is terminated in front of it (see §6).
- **The decoders are large C, C++ and Rust code reading untrusted files.** A memory bug in one is contained by the WebAssembly sandbox and the worker: it has no network, DOM or folder access of its own, and the worst expected outcome is a missing preview, a wrong picture or a crashed worker.
- **Browser support** — the app requires the File System Access API (Chromium-based browsers only).
- **A local process takes the bridge port first (Low on a one-user computer, Medium on a shared one).** The bridge port (default 41174) is unprivileged, so any local process can bind it before the MCP server does, and the tab (when the user has turned the AI agent bridge on) would then accept its calls. Not High: the process runs on the user's own machine, the tab does no more than the tools allow (sort, folder add/delete, marks, undo) inside the one folder the user granted, never overwrites, and the caller needs to know the call shapes. On a one-user computer such a process can already read and delete the same files directly. On a shared computer another user could use the tab to act on a folder they cannot reach: use a private machine or leave the AI agent bridge off. A pairing code would close it but needs a UX decision; not done.
- **A local process can pretend to be the tab.** `Origin` stops web pages, not local programs (they can set any header). A fake tab could only answer the AI agent with false data; it receives no more than the calls Claude Code sends. Low.
- **No-tab mode reads any folder the AI agent names (`project_path`).** By design (the MCP server runs with the user's rights and an agent such as Claude Code usually has file tools already). It only lists image names and reads the project database and catalog; writes are limited to the catalog and the audit log. Low.
- **`project_path` that ends with the open project's folder name is sent to the tab.** `usesTab` compares the last path segment only, so another folder with the same name is served by the open project. Low (an integrity mix-up, not a bypass of the tab's own checks).

---

## 9. Hardening recommendations for operators

- Pin the image by digest and run `bun audit` / `docker scout` (or Trivy) in CI on every build.
- Serve only over HTTPS; consider submitting the domain to the [HSTS preload list](https://hstspreload.org/).
- Keep the container updated (`docker compose pull && up -d --build`) so dependency patches ship.
- Do not add cross-origin `<script>`/`connect` sources to the CSP; the app is designed to need none.
- If you fork, keep build tools in `devDependencies` and retain the `overrides` in `package.json`.
- Deploy only the `web` service. Do not start the `development` profile (SonarQube and its MCP server) on a server, and if you must publish its ports, keep them on `127.0.0.1`.
- Do not copy `sonarqube/.env` or a root `.env` into an image or a repository; they hold the scan token.

---

## 10. Audit changelog

- **2026-12-24** — NATA builds its own decoding engines (LibRaw, hayro-jpeg2000, jxl-rs, GoPro VC-5, FFmpeg) and plays videos with them and the device's decoders; TIFF uses geotiff. LibRaw and FFmpeg are LGPL (see `NOTICE`); the limits are in §4.4; no engine uses `eval`; `hono` override.
- **2026-07-14** — Full audit for v2.0.1: patched `exifreader`; removed `shadcn` from production deps; pinned dev-tree advisories to a clean `pnpm audit`; added DB sanitization and folder-name validation; replaced the nginx deployment with a hardened non-root Node/helmet single-container setup; added `security.txt` and this policy.
- **2026-10-24** — Deployment moved from the Node/helmet server to an unprivileged nginx configured in the `Dockerfile`; `server/` removed (no npm packages in the runtime image). Header set unchanged; Node 24 only in the build stage.

- **2026-11-29** — Audit for v2.8.0 (folder access, MCP bridge, headers, untrusted input, secrets, dependencies).
  - Fixed, Medium: the MCP server did not handle a `ws` `error` event, so a malformed or oversize frame from a client could throw out of the process and stop the server. Both the accepted and the refused socket now handle it.
  - Fixed, Low: no message size limit on the bridge. The server now refuses tab messages over 2 MiB (`maxPayload`, close code 1009; `ws` defaults to 100 MiB) and the tab ignores server messages over 2 MiB.
  - Fixed, Low: folder names read from `.nata-sort-db.json` were typed but not checked. A folder with an empty, over-255-character, `.`/`..` name or one with a path separator or control character is dropped on load.
  - Checked, no finding: folder access is requested only from a user gesture (picker or "Resume project"), recent-project handles are re-validated and never stored in the project DB; every copy/move/restore goes through `getUniqueFileName` (only `.nata-sort-db.json`, the catalog and the audit log are rewritten on purpose); folder names are validated before `getDirectoryHandle({ create: true })`, MCP photo names are looked up among the open photos and never used as paths; the bridge accepts only configured `Origin`s on `127.0.0.1`, one tab; the audit log holds names and counts, never contents; the CSP and the 14 headers in `firebase.json` and the `Dockerfile` are identical; no secrets or `.env` files in the repository; `bun audit` reports no known vulnerabilities.
  - Accepted (see §8): a local process taking the bridge port first (Low to Medium), a fake tab, `project_path` reach, the basename match. Not High, so no pairing-code UX was started.

- **2026-12-20** — Documentation reconciled with the code (no new audit run, no new finding). Re-read against the code: the CSP and the 14 headers are the same in the `Dockerfile` nginx config and `firebase.json`; the bridge controls above (loopback bind, `Origin` allow-list and missing-`Origin` refusal, one tab, 2 MiB limit, `error` handling, elicitation for Cut / folder delete / more than 20 photos, audit log of names and counts); the DB sanitizers; `getUniqueFileName` on every copy, move and restore with Copy as the default; the SonarQube and MCP dev ports bound to `127.0.0.1`. `bun audit` was not re-run for this entry; the last recorded result stays "No known vulnerabilities found".

## AI agent bridge (MCP)

Optional and **off by default** (Settings > MCP; the choice is kept per origin in `localStorage`, and the app opens no connection while it is off). When on, the tab opens one WebSocket to `ws://127.0.0.1:<port>` (default 41174), where the MCP server listens. The AI agent starts that server from the config copied in Settings > MCP (`npx -y <origin>/mcp`), or from a clone with `node mcp/server.ts` (Node 24 or newer; `bun run mcp` also works). Nothing leaves the computer.

- The server (`mcp/bridge.ts`) listens on `127.0.0.1` only and refuses, at the handshake, any request with a missing `Origin` or one that is not NATA's (the production domain and the dev ports `localhost:5174` / `127.0.0.1:5174`, from `MCP_BRIDGE_ORIGINS` in `design-system/lib/mcp-bridge.ts`; `NATA_MCP_ORIGINS` adds more for tests). Only one tab is accepted at a time (a second is closed with code 4001), and a `hello` with another protocol version or another app is closed with 4002. `NATA_MCP_PORT` must be 1024–65535.
- Messages from the server are untrusted input to the tab: they are validated (`parseServerMessage`), and every tool parameter is validated again before it reaches the app's own actions (strings and lists bounded: names at most 255 characters, at most 5,000 photo names per call, pages of at most 1,000; unknown folders and photos are `NOT_FOUND`, bad values `INVALID`). Calls run one at a time (queued on the server) and are refused with `BUSY` while the project is loading, a sort is running or a dialog is open. A call that gets no answer in 120 s fails (any `progress` message restarts the timer).
- A tool failure reaches the agent as `CODE: message` only (`NO_TAB`, `NO_PROJECT`, `NOT_FOUND`, `INVALID`, `BUSY`, `DENIED`, `FAILED`): no stack and no file path.
- Destructive actions (Cut mode, deleting a sort folder, sorting more than 20 photos, and switching NATA to Cut) need the user's confirmation through MCP elicitation, asked by the server (`mcp/confirm.ts`) before it sends the call; `plan_sort` and the folder delete's dry run show the effect first. A client that cannot ask, or a declined, cancelled or failed prompt, means `DENIED`; no parameter skips it. Undo and "never overwrite a file" still apply.
- Every call is appended to `.nata-sort-mcp-log.jsonl` in the project folder (last 1,000 lines; names and counts only, never file contents: the tab's side keeps strings to 80 characters, lists to 5 items and a summary to 120 characters). There is one writer, `appendAudit` in [`src/core/project/services/audit.service.ts`](../src/core/project/services/audit.service.ts): the tab calls it with the browser's folder handle (`src/features/mcp-bridge/services/bridge.service.ts`), the server without a tab through `mcp/disk.ts` and a `node:fs` folder (`mcp/node-folder.ts`). It serializes writes (read, append, trim to 1,000 lines) and never throws, so a log that cannot be written does not fail the call.
- Without a tab the server can only read a project folder on disk and write rating, label and flag to the shared catalog, with the catalog's write rules (re-read, three-way merge, `revision + 1`, `.bak`, atomic rename, validated).
- Messages from the tab are limited to 2 MiB (`maxPayload`, close code 1009), and so are messages the tab accepts from the server. The server handles the socket `error` event, so an oversize or malformed frame cannot stop the process.
- **The published package has one runtime dependency, `ws`** (the WebSocket server of the bridge; version taken from the root `devDependencies`). `scripts/build-mcp.ts` bundles everything else (the MCP SDK, `zod`, the engine code) into `server.mjs` inside the `dist/mcp` tarball, so `npx` installs `ws` and nothing more (`engines.node >= 24`); the bundled dependencies' licenses ship as `THIRD-PARTY-LICENSES.md`. `ws` sits in the audited tree (`bun audit`); its default frame limit is 100 MiB, hence the explicit `maxPayload`.
- Known limit: the tab trusts whoever answers on the configured loopback port. A hostile local process that binds the port first could send calls to the tab; it still cannot do more than the tools allow, and destructive tools are not confirmed by the tab itself.
- **The MCP launcher runs code from the app's origin on every start (accepted).** The config copied from Settings > MCP is `npx -y <origin>/mcp`. The package's `bin` is a small launcher that downloads `/mcp` (https only, or http on this computer) at each start, takes `server.mjs` out of it, saves it in `~/.cache/creative-suite-mcp/nata-mcp/` and runs it with the user's rights; if the download fails it runs the last saved copy. Whoever controls that origin (or its TLS) can therefore run code on the user's computer. Accepted: the same origin already serves the app, the user chooses to paste the config, and a pinned copy would never get fixes. Anyone who wants no automatic update can run `node mcp/server.ts` from a clone instead.
