// Packs the MCP server for `npx -y <origin>/mcp` (design-system/foundations/Mcp.mdx):
// one bundled JS file (app code and dependencies included, nothing to install) as the file dist/mcp. Node refuses to
// strip types inside node_modules, so the file is real JS. Runs after `vite build`.
import { execFileSync } from "node:child_process"
import { copyFileSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { build } from "vite"

const root = new URL("..", import.meta.url).pathname
const { version } = JSON.parse(readFileSync(`${root}package.json`, "utf8")) as { version: string }
const pkgDir = `${root}dist/.mcp-pkg`
const outDir = `${root}dist/.mcp-out`

rmSync(pkgDir, { recursive: true, force: true })
mkdirSync(pkgDir, { recursive: true })
mkdirSync(outDir, { recursive: true })

await build({
  root,
  configFile: false,
  logLevel: "warn",
  define: { __MCP_VERSION__: JSON.stringify(version) },
  ssr: { noExternal: true, target: "node" },
  build: {
    ssr: `${root}mcp/server.ts`,
    outDir: pkgDir,
    emptyOutDir: false,
    target: "node24",
    minify: false,
    copyPublicDir: false,
    license: { fileName: "THIRD-PARTY-LICENSES.md" }, // the bundled dependencies' licenses
    rollupOptions: { output: { format: "esm", entryFileNames: "server.mjs" } }
  }
})

// `bin` is the suite's shared launcher: it downloads /mcp again on each start and runs `server.mjs` from it,
// because npx would otherwise keep the first copy forever (design-system/lib/mcp-launcher.mjs).
copyFileSync(`${root}design-system/lib/mcp-launcher.mjs`, `${pkgDir}/launcher.mjs`)
for (const file of ["LICENSE", "NOTICE"]) copyFileSync(`${root}${file}`, `${pkgDir}/${file}`)
writeFileSync(
  `${pkgDir}/package.json`,
  JSON.stringify(
    {
      name: "nata-mcp",
      version,
      license: "Apache-2.0",
      type: "module",
      bin: { "nata-mcp": "launcher.mjs" },
      engines: { node: ">=24" }
    },
    null,
    2
  )
)
const packed = execFileSync("bun", ["pm", "pack", "--quiet", "--destination", outDir], {
  cwd: pkgDir,
  encoding: "utf8"
}).trim() // the tarball's full path
renameSync(packed, `${root}dist/mcp`) // a file named `mcp`, served at /mcp
rmSync(pkgDir, { recursive: true, force: true })
rmSync(outDir, { recursive: true, force: true })
console.log(`dist/mcp (nata-mcp ${version})`)
