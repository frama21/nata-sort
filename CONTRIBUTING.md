# Contributing to NATA

Thanks for helping. NATA is a local-first photo and video sorter: it works on the user's own files, in the
browser, and never uploads them. Most rules below come from that.

Read the [README](README.md) first for the features, architecture and commands. For more depth see
[docs/PRINCIPLES.md](docs/PRINCIPLES.md) (engineering rules and the Definition of Done) and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Set up

Requires Node 22.23.4+ and bun 1.5.0+, and a Chromium-based browser (Chrome, Edge, Opera) to run the app.

```bash
bun install
bun run dev --port 5174   # http://localhost:5174
```

bun is the package manager, the test runner (`bun test`, with happy-dom), the type checker (`bun check`) and the
formatter (`bun fmt`, options in `bunfig.toml`). Scripts are TypeScript files run with bun. Run package scripts
with `bun run <script>`.

## Branches and commits

- Work on a branch from `develop` and open the pull request against `develop`. `main` gets releases.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org): `type(scope): summary`,
  for example `fix(catalog): keep unknown keys when writing` or `docs: sync docs with the code`. Types used here:
  `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `build`, `chore`.
- Keep one change per pull request, and say in its description what you tested and how.

## Rules for code

These are not style preferences. A change that breaks one is not merged.

- **Privacy first.** No uploads, telemetry, analytics or new network requests. Do not weaken the
  Content-Security-Policy or add a `connect-src` for user content.
- **Never overwrite user files.** Name new files with `getUniqueFileName`. Copy is the default mode, and
  destructive actions stay undoable.
- **Project database writes** go through `enqueue` / `writeChain` in
  `src/core/db/stores/db-session.store.ts` (`project-db.store.ts` calls them). The shared catalog `.creative-suite.json` is written only
  through `src/core/catalog/services/catalog.service.ts`. The operation log and the database never hold file
  handles or `File` objects.
- **Input is hostile.** Validate and bound files, database fields and folder names. No `dangerouslySetInnerHTML`
  on untrusted data. SVG is shown only through `<img>`.
- **Layout.** Three layers: the engine `src/core` (pure TypeScript: no React, zustand's React binding, i18next
  or DOM), the adapter `src/app`, and the UI in `src/features` and `src/shared`. Imports go one way, outside code
  reaches the engine only through its doors (`@/core/<engine>`: `ports`, `project`, `catalog`, `collections`, `db`, `files`, `folders`, `recent`, `media`,
  `session`), and another feature only through its `index.ts`. Sorting logic goes in `src/core`, not in
  a component or a hook. `bun run check:architecture` and oxlint enforce this. Inside the engines and the feature
  modules the folder structure is fixed too (one folder per kind, one suffixed file per topic, a barrel per folder),
  checked by `bun run check:structure` and the oxlint rule `nata/structure`. See the README section
  "Architecture" for the rules and for adding or removing a feature.
- **UI text.** No hard-coded strings. Add each key to both `locales/en.json` and `locales/id.json` in the folder
  that uses it (a key used by several layers goes in the lowest one), and render it with `t()`. `src/app/i18n`
  registers every `locales/` folder by itself.
- **UI look.** Components follow the suite guide in [`design-system/`](design-system/README.md). That folder is a
  synced copy: do not edit it here. If a component or pattern you need is missing from the guide, raise it so it
  is added to the guide first, then build it in `src/`. Restyling must not remove an existing feature.
- **File formats** are added only in `src/core/media/constants/` (`file-formats.constants.ts`, with RAW and video in
  `raw-formats.constants.ts` and `video-formats.constants.ts`).
- **Resources.** Revoke blob URLs and terminate WASM workers when done. Wrap user-facing async work in
  `try/catch/finally` and tell the user (a toast or the status indicator) when it fails.
- **Dependencies.** Keep production dependencies few. Build tools go in `devDependencies`. Pin vulnerable
  transitive packages in `overrides` in `package.json`. A new dependency must pass `bun audit`.
- **Ask before changing** the CSP and security headers (the nginx config in the `Dockerfile` and
  `firebase.json`), the 20 s libraw timeout, or the
  database schema version `"2.0"`.
  Bumping the schema version resets every user's project.
- **Lint** is oxlint (`.oxlintrc.json`, warnings fail). Every function declaration needs a JSDoc block (lint enforces it), and exported
  arrow functions and components get one too, as in the rest of the code. A rule
  oxlint lacks is written as a custom rule in `oxlint/plugin.ts` with a test in
  `src/shared/tests/unit-test/lint`. Do not add ESLint.
- **Language.** Code, comments, README, CHANGELOG and this file are in English.

## Decoding engines

The WebAssembly decoders in `src/app/platform/engines/<name>/` are built by NATA and committed; never edit the output by
hand (the small `nata-jp2.mjs` glue and its types are the exception: they are written by hand). Each has a recipe in
`scripts/engines/<name>/` (`libraw`, `jp2`, `jxl`, `vc5`, `video`) with pinned versions, commits or checksums and a
pinned Docker image. To rebuild one, run its script from the repository root (Docker and network access are needed):

```bash
scripts/engines/<name>/build.sh
```

- To change a library version, edit the version and its checksum or commit in the recipe, rebuild, and commit recipe and
  output together. This is also how the LGPL libraries (LibRaw, FFmpeg) can be replaced.
- Keep the safety settings: no `eval` or `new Function` (`-sDYNAMIC_EXECUTION=0`), bounded sizes, and for FFmpeg the
  LGPL configuration only (never `--enable-gpl`, `--enable-nonfree` or `--enable-version3`).
- Never add a decoder for a codec that needs a patent license or whose status is unclear (see ADR-15 in
  [docs/DESIGN.md](docs/DESIGN.md)); `scripts/engines/codecs.test.ts`, part of `bun run check`, fails when one gets in.
- A new engine or library version needs its license text next to the output and its entry in `NOTICE`.
- The video engine has a check on your own files: `bun scripts/engines/video/check.mjs file...`.

## Tests

Tests live next to the code they cover: `tests/unit-test/`, `tests/integration-test/` and
`tests/e2e-test/` inside the feature, `src/core/<engine>`, `src/app` or `src/shared` folder. The MCP server's
tests are in `mcp/tests/`. The shared setup and test doubles are in `src/test/` (preloaded by `bunfig.toml`).

| Command | Runs |
| --- | --- |
| `bun run test` | `bun test --parallel` over `src` and `mcp` (unit, integration, mcp) |
| `bun run test:coverage`, then `bun run check:coverage` | Every area of the code (8 in `scripts/coverage-baseline.json`) is at 100% line coverage; a drop fails. Add tests for new code |
| `bun run test:unit`, `test:integration`, `test:mcp` | One of the three groups |
| `bun run test:e2e` | Playwright on a production build (Chromium; `*.webkit.spec.ts` on WebKit iPhone 14) |

A bug fix comes with a test that fails without the fix. A new feature comes with unit tests for its logic and,
when it changes a user flow, an end-to-end test. Unit and integration tests use the in-memory file system in
`src/test/global-mocks/file-system.ts`; Playwright tests use real handles in the browser's private file system.

Static analysis is optional and local: `bun run sonar:setup` once, then `bun run sonar` runs the tests with coverage
and scans the project with SonarQube in Docker (see [sonarqube/README.md](sonarqube/README.md)). The scan stays at 0
issues: fix a finding in the code instead of silencing it.

UI changes are also checked by hand in the browser at a desktop width (about 1280 px) and a phone width (about
390 px), in both English and Indonesian.

## Before you open a pull request

Every item must pass:

- [ ] `bun run check` (lint, typecheck, architecture, structure, contrast, tokens, test:guards)
- [ ] `bun run format:check`
- [ ] `bun run test` and `bun run test:coverage` then `bun run check:coverage`, plus `bun run test:e2e` when a
      user flow changed
- [ ] `bun run build`
- [ ] `bun audit` reports no known vulnerabilities
- [ ] New UI text exists in both `en.json` and `id.json`
- [ ] Docs updated where the change touches them: `README.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md`,
      `docs/DEPLOYMENT.md`, a feature's `README.md`
- [ ] A line under `## [Unreleased]` in [CHANGELOG.md](CHANGELOG.md) (create the section if it is missing), in
      the group that fits: Added, Changed, Fixed, Removed, Security

## Releases

Versions follow [Semantic Versioning](https://semver.org). A release sets `version` in `package.json`, turns
`[Unreleased]` into `[x.y.z] - YYYY-MM-DD` in the changelog (the `[Unreleased]` heading is removed with it, and comes back with the next change), and updates the version in the header of each
document in `docs/` that carries one (`Version x.y.z` under the title; `docs/PRODUCT_KNOWLEDGE.md` has it in its
first table). Publishing a release also means publishing the LGPL sources: see
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#release-lgpl-sources).

## License

NATA is licensed under the [Apache License 2.0](LICENSE). By sending a contribution you agree that it is licensed
under the same terms (section 5 of the license). A new production dependency must have a license compatible with
Apache 2.0 (MIT, ISC, BSD, Apache 2.0, MPL 2.0 used unmodified); when its license needs more than the
generated `THIRD-PARTY-LICENSES.md` (for example LGPL code or a font), add it to [NOTICE](NOTICE).

## Security issues

Do not open a public issue for a vulnerability. Report it privately through
[GitHub security advisories](https://github.com/frama21/nata-sort/security/advisories/new). The policy and threat
model are in [docs/SECURITY.md](docs/SECURITY.md).
