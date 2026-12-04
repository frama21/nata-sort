// Route `/mcp` on the Vite dev server (see SettingsDialog README, "Route /mcp"): the same package as production, so the
// config in Settings > MCP is `npx -y <origin>/mcp` in dev too, with no path into the repo.
// On each request it runs the app's own pack step (the one `pnpm build` uses) and serves `dist/mcp` without caching.
// ponytail: packs on every request (a few seconds); fine for dev, where /mcp is fetched once per MCP start.
import { execFile } from "node:child_process"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { promisify } from "node:util"
import type { Plugin } from "vite"

/**
 * Dev-only Vite plugin that serves `<root>/dist/mcp` at `/mcp`, packed fresh on each request.
 * @param root - The app's repo folder.
 * @param pack - A script path run with `node` (relative to `root`), or a function that writes `dist/mcp`.
 * @returns The plugin.
 */
export function mcpDevRoute(root: string, pack: string | (() => Promise<unknown>)): Plugin {
  const run = typeof pack === "string" ? () => promisify(execFile)(process.execPath, [pack], { cwd: root }) : pack
  let packing: Promise<unknown> | null = null
  return {
    name: "suite-mcp-dev-route",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split("?")[0] !== "/mcp") return next()
        packing ??= run().finally(() => (packing = null))
        packing
          .then(() => readFile(join(root, "dist/mcp")))
          .then(body => {
            res.writeHead(200, { "Content-Type": "application/gzip", "Cache-Control": "no-cache", "Content-Length": body.length })
            res.end(body)
          })
          .catch((e: unknown) => {
            res.statusCode = 500
            res.end(`MCP package could not be packed: ${e instanceof Error ? e.message : String(e)}`)
          })
      })
    }
  }
}
