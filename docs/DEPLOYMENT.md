# Deployment Guide

How to build, run, and host NATA. Two first-class targets are supported — a **single hardened Docker container** and **Firebase Hosting** — and both ship the **same** strict security headers.

Version 2.12.0 · Last audited against the code 2026-12-24 · Status: Living document

> **Guiding principles.** This guide and the codebase follow six code principles — **Clean Code**, **YAGNI**, **DRY**, **KISS**, **Semantic** naming/HTML, and **A11y**. In deployment they show up as a deliberately minimal, single-purpose runtime (KISS/YAGNI), one canonical security-header definition mirrored across targets (DRY), and readable, self-documenting config. Full definitions: **[PRINCIPLES.md](PRINCIPLES.md)**.

---

## 1. Overview

NATA is a static single-page app: the build output in `dist/` is just HTML, JS, CSS, and WASM (the decoding engines; the service worker precaches them, about 8.6 MB in total). The only job of a deployment is to serve those files **with the right security headers and MIME types** and route unknown paths back to `index.html`.

There is **no separate reverse proxy** in the stack: the container is a single unprivileged nginx whose config lives in the `Dockerfile`. Pick one target:

| Target | Best for | Entry point |
| --- | --- | --- |
| **Docker Compose** (recommended) | Self-hosting, homelab, VPS, any container platform | [`docker-compose.yml`](../docker-compose.yml) + [`Dockerfile`](../Dockerfile) (build + nginx config) |
| **Firebase Hosting** | Zero-ops managed HTTPS + CDN | [`firebase.json`](../firebase.json) + [`.firebaserc`](../.firebaserc) |

Both targets apply the identical header set documented in [SECURITY.md](SECURITY.md) §4.

---

## 2. Prerequisites

- **Build (outside Docker only):** bun 1.5.0+ and Node 22.23.4+ (`engines` and `packageManager` in `package.json`; every script runs on bun). The Docker build needs neither.
- **MCP server (running it, not building it):** Node 24+ (`engines` of the `dist/mcp` package).
- **Docker target:** Docker Engine + Compose v2.
- **Firebase target:** the Firebase CLI (`npm i -g firebase-tools`) and access to the Firebase project in [`.firebaserc`](../.firebaserc).

---

## 3. Option A — Docker Compose (recommended)

```bash
docker compose up -d --build    # build image + run → http://localhost:8080
docker compose logs -f          # follow logs
docker compose down             # stop & remove
```

### What the image is

A two-stage [`Dockerfile`](../Dockerfile):

1. **build** (`oven/bun:1.5.0-alpine`) — no Node in the image chain. `bun install --frozen-lockfile` (with `package.json` + `bun.lock` copied first) then `bun run --bun build` → `dist/` (`--bun` runs vite, tsc and the build scripts on bun): the SPA, plus `dist/mcp`, the MCP server package built by `scripts/build-mcp.ts` (see §5). Of `design-system/`, only `lib/` is in the build context (`.dockerignore`).
2. **runtime** (`nginxinc/nginx-unprivileged:alpine`) — the nginx config is a heredoc in the `Dockerfile` (the repo's only deploy files are `Dockerfile` and `docker-compose.yml`); `dist/` is copied to `/usr/share/nginx/html`. Runs non-root on `:8080`. No Node, no toolchain, no frontend deps.

The nginx config is described in §5.

### Compose hardening

[`docker-compose.yml`](../docker-compose.yml) is production-ready by default for the `web` service (the only one a plain `docker compose up` starts; the `sonarqube`, `sonar-scanner` and `sonarqube-mcp` services belong to the `development` profile, see [`sonarqube/README.md`](../sonarqube/README.md), and are never part of a deployment):

| Setting | Effect |
| --- | --- |
| `read_only: true` + `tmpfs: /tmp` | Immutable root filesystem; only `/tmp` is writable. |
| `security_opt: [no-new-privileges:true]` | Blocks setuid privilege escalation. |
| `cap_drop: [ALL]` | No Linux capabilities (none are needed to bind :8080 as non-root). |
| `deploy.resources.limits` | 1 CPU / 128 MB (reservation 32 MB). |
| `logging` | json-file, rotated at `10m × 3`. |
| `healthcheck` + `restart: unless-stopped` | Self-healing via the `/healthz` probe. |

### Updating

```bash
git pull
docker compose up -d --build    # rebuild picks up dependency patches
```

---

## 4. Option B — Docker without Compose

```bash
docker build -t nata-sort .
docker run -d -p 8080:8080 --name nata-sort \
  --read-only --tmpfs /tmp --cap-drop ALL \
  --security-opt no-new-privileges \
  nata-sort
```

---

## 5. The nginx config (in the `Dockerfile`)

Behavior:

- Sets the strict CSP + full security-header set (`add_header ... always`, declared once at server level) and enables cross-origin isolation (COOP + COEP + CORP). HSTS is always sent; browsers only honour it over HTTPS. `connect-src` allows `'self'`, `blob:`, `data:` and two loopback WebSocket origins (`ws://127.0.0.1:41174`, `ws://localhost:41174`) for the opt-in AI-agent (MCP) bridge; no remote host.
- Accepts **`GET`/`HEAD` only** (`405` otherwise); no cookies, no upstream calls.
- Serves hashed `/assets/*` with `immutable` caching; everything else (HTML, `sw.js`, `manifest.webmanifest`, and the MCP server package `/mcp`) with `no-cache`. `Cache-Control` comes from a map and omits `always`, so 404s are never `immutable`.
- Emits correct `application/wasm` and `application/manifest+json` MIME types.
- Serves `/.well-known/security.txt`; exposes `/healthz` (`200 ok`, no access log).
- Serves the MCP server package at `/mcp` (`location = /mcp`, `expires -1`, so it is `no-cache` without a per-location `add_header` that would drop the security headers).
- SPA fallback: unknown *navigation* paths → `index.html`; missing *assets* (under `/assets/` or with a file extension) → real `404`.
- Compresses responses with gzip (stock nginx has no brotli).

There are no environment variables. To change a header or cache rule, edit the heredoc in the `Dockerfile` and rebuild; keep it identical to `firebase.json` (§6).

### The MCP package (`dist/mcp`)

`bun run build` ends with `scripts/build-mcp.ts`, which bundles `mcp/server.ts` into one `server.mjs`, adds the suite's shared launcher (`design-system/lib/mcp-launcher.mjs`) as the `bin`, and packs it with `bun pm pack` into the file `dist/mcp` (an npm tarball named `nata-mcp`, served at `<origin>/mcp`; Settings > MCP copies `npx -y <origin>/mcp`). Everything is bundled except **`ws`**, which is the package's only runtime dependency (version taken from the root `package.json`); it needs Node >= 24. The launcher downloads `/mcp` again on each start, so an update of the site updates the server. In dev, `vite` serves the same route (`mcpDevRoute`).

Run locally against a fresh build:

```bash
docker compose up -d --build   # → http://localhost:8080
```

---

## 6. Option C — Firebase Hosting

[`firebase.json`](../firebase.json) (site `nata-sort`, public dir `dist`) mirrors the container's 14 security headers (CSP, COOP/COEP/CORP, HSTS, Referrer-Policy, X-Frame-Options, Permissions-Policy, …), sets immutable caching for `/assets/**`, `no-cache` for `index.html` / `/mcp` / `sw.js` / `manifest.webmanifest` (the latter with `Content-Type: application/manifest+json`), and rewrites unknown paths to `/index.html`. Because Firebase serves over HTTPS, **HSTS is actually effective there**.

```bash
bun run build                 # produce dist/ (the app and dist/mcp)
firebase deploy --only hosting
```

Notes:

- The `ignore` list (`firebase.json`, `**/node_modules/**`) intentionally does **not** exclude dotfiles, so `dist/.well-known/security.txt` is deployed.
- [`.firebaserc`](../.firebaserc) only maps the project alias (`default` → the Firebase project); it holds **no security configuration** — all hosting security lives in `firebase.json`.
- `firebase.json` and `.firebaserc` are version-controlled (like the `Dockerfile`) because they carry the production security posture.

---

## 7. TLS / HTTPS

- **Firebase Hosting** provides managed HTTPS automatically.
- **Container:** it speaks plain HTTP; terminate TLS at your platform edge (Cloudflare, a cloud load balancer, or an existing Caddy/Traefik) and forward to `:8080`. HSTS is sent but inert over plain HTTP by design.
- Consider the [HSTS preload list](https://hstspreload.org/) once you serve a stable HTTPS domain.

---

## 8. Verification

```bash
# Container
docker compose up -d --build
curl -sSD - http://localhost:8080/ -o /dev/null   # inspect headers
curl -s http://localhost:8080/healthz             # → ok

# Expect: CSP + COOP/COEP + HSTS + Permissions-Policy present;
# /assets/* → immutable; POST / → 405; missing /assets/x.js → 404;
# /mcp → 200, Cache-Control: no-cache.
```

See [SECURITY.md](SECURITY.md) §7 for the full verification checklist.

---

## 9. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| `SharedArrayBuffer is not defined` | Cross-origin isolation missing — ensure COOP `same-origin` + COEP `require-corp` reach the browser (both targets set them; a proxy must not strip them). |
| HSTS not applied | HSTS is only honoured over HTTPS; terminate TLS in front of the container. |
| A video does not play or has no details | The engine under `/assets/` was not served: check that `.wasm` files are sent as `application/wasm`. Or the file is damaged, or its codec is one the device has to decode and cannot (the viewer names it). |
| Static asset returns `index.html` | Should not happen — nginx returns `404` for missing assets. Verify you built with `bun run build` and the asset exists in `dist/`. |

---

## Release: LGPL sources

FFmpeg and LibRaw are LGPL, and the app delivers them as WebAssembly. With every release or deployment, offer their
exact sources at the same place as the app, for example as files of the GitHub release:

1. FFmpeg 9.1: `ffmpeg-9.1.tar.xz`, the tarball whose checksum is in `scripts/engines/video/build.sh`.
2. LibRaw 0.22.1, with the LibRaw-Wasm wrapper and Little CMS 2.19.1 it is built with: archives of the three commits
   named in `scripts/engines/libraw/inner.sh`.
3. The recipes: `scripts/engines/` at the released commit. They hold the changes made to both libraries and the steps
   to rebuild and replace them.

When a version changes, publish the new sources with that release and keep the older ones beside the older releases.

## 10. Related documents

- [ARCHITECTURE.md](ARCHITECTURE.md) — where the deployment fits in the system.
- [SECURITY.md](SECURITY.md) — the authoritative security-header and hardening reference.
- [TDD.md](TDD.md) — nginx config + container technical design.
- [README](../README.md) — quick-start.
