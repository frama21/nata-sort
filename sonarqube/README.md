# SonarQube (dev only)

Static analysis (bugs, code smells, security hotspots, duplication, coverage) of `src/`, `mcp/` and `scripts/` as one
project (`nata`). It runs only under the `development` Compose profile, never from a plain `docker compose up`.

## First-time setup (automatic)

```bash
bun run sonar:setup
```

It needs Docker with Compose v2, `openssl` and `curl`. It starts SonarQube and the SonarQube MCP server, and while `SONAR_TOKEN` is empty it:

1. creates `sonarqube/.env` from `.env.example` (and an empty root `.env` when there is none);
2. replaces the default `admin`/`admin` password with a random one (`SONAR_ADMIN_PASSWORD` in `sonarqube/.env`, so you
   can still sign in to the UI);
3. generates a **User Token** (`nata-dev`) into `SONAR_TOKEN` in `sonarqube/.env`, and copies it into the root `.env`
   for the `sonarqube-mcp` service.

A User Token (not a Global Analysis Token) is used on purpose: SonarQube blocks Global Analysis Tokens from
`/api/hotspots/search`, so `bun run sonar:export` would silently skip the hotspots.

Running it again is safe: a filled `SONAR_TOKEN` is never regenerated. If the admin password was changed earlier and no
token exists, the script warns; then do it by hand: UI > My Account > Security > Generate Token (type **User Token**),
paste it into `SONAR_TOKEN` in `sonarqube/.env`, and run `bun run sonar:setup` again. Both `.env` files are gitignored.

## Scan

```bash
bun run sonar        # same as: sh sonarqube/scan.sh
```

It runs `bun run test:coverage` first, starts SonarQube afterwards (its JVM and Elasticsearch idle at about 2 GiB and
would starve the tests if they ran first), waits for it, and runs the scanner container
(`docker compose run --rm sonar-scanner`, as your user so `.scannerwork/` is not root-owned). Dashboard:
http://localhost:9000/dashboard?id=nata (`${SONARQUBE_PORT:-9000}`).

The scan config is `sonarqube/sonar-project.properties`. The coverage is bun's `coverage/lcov.info`, the same file
`bun run check:coverage` reads. `bun run sonar` stays at **0 issues** and 100% coverage: fix a finding in code, and where a rule is
genuinely wrong for the case use `// NOSONAR: <reason>` on that line.

## MCP server (`sonarqube-mcp`)

Started by `bun run sonar:setup` (image `sonarsource/sonarqube-mcp`), Streamable HTTP at `http://127.0.0.1:8081/mcp`
(`${SONARQUBE_MCP_PORT:-8081}`, bound to localhost). It reads `SONAR_TOKEN` from the root `.env` and adds about 1 GiB
while a client is connected, so stop it before `bun run sonar` on a memory-tight machine
(`docker compose stop sonarqube-mcp`).

**Claude Code client.** Register it once per developer with your own User Token; it lives in `~/.claude.json`, never in
the repo:

```bash
claude mcp add-json sonarqube '{"type":"http","url":"http://127.0.0.1:8081/mcp","headers":{"Authorization":"Bearer <your token>","SONARQUBE_TOOLSETS":"issues,quality-gates","SONARQUBE_READ_ONLY":"true"}}' --scope local
```

Then reconnect with `/mcp` (or restart the session). The server is read-only: it lists issues and the quality gate but
cannot change an issue's status.

## Export the issues to Markdown

```bash
bun run sonar:export
# same as: bun --env-file=sonarqube/.env sonarqube/export-issues.ts
```

Pulls every open issue (and the hotspots pending review) through the SonarQube web API and writes
`sonarqube/ISSUES.md`: grouped by severity, with counts, a link back to each issue and a snippet of the flagged lines
(read from your working tree, flagged lines marked with `>`). It does not scan again; it reads whatever the last
`bun run sonar` produced. `ISSUES.md` is gitignored.

## What is configured

- `docker-compose.yml`: the `sonarqube` (pinned to 26.9 community, embedded H2 so the data does not survive
  `docker compose down -v`), `sonar-scanner` (`sonarsource/sonar-scanner-cli`) and `sonarqube-mcp` services, all in
  the `development` profile.
- `sonarqube/sonar-project.properties`: the sources, the test files, the exclusions (and the files left out of the
  coverage), the tsconfig per project and the lcov path.
- `sonarqube/.env.example`: the template of `sonarqube/.env` (`SONAR_TOKEN`, and the ports if you change them).
- `sonarqube/setup.sh`, `scan.sh`, `export-issues.ts`: the three commands above.

## Stopping it

```bash
docker compose stop sonarqube sonarqube-mcp
```
