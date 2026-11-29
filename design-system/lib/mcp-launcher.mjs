#!/usr/bin/env node
// The `bin` of the MCP package each app serves at `/mcp` (see Fondasi/MCP and SettingsDialog README, "Route /mcp").
// `npx -y <origin>/mcp` installs the package once and keeps that copy forever (its cache is keyed by the spec, which never
// changes). So on every start this launcher downloads `/mcp` again, takes `package/server.mjs` out of the tarball and
// runs that, keeping the last good copy for when the app cannot be reached. Plain JS, Node built-ins only.
import { createHash } from "node:crypto"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { homedir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { gunzipSync } from "node:zlib"

const SERVER = "package/server.mjs"
const TIMEOUT_MS = 5000

/**
 * One file's content out of a gzipped tarball (`npm pack` output: ustar, regular files).
 * @param {Uint8Array} tgz - The tarball.
 * @param {string} name - Path inside it, e.g. `package/server.mjs`.
 * @returns {Buffer | null} The content, or null when the file is not there.
 */
export function extractFile(tgz, name) {
  const tar = gunzipSync(tgz)
  const text = (at, len) => tar.subarray(at, at + len).toString("utf8").replace(/\0.*$/s, "")
  for (let at = 0; at + 512 <= tar.length; ) {
    const base = text(at, 100)
    if (!base) break
    const prefix = text(at + 345, 155)
    const size = parseInt(text(at + 124, 12).trim() || "0", 8)
    const body = at + 512
    if ((prefix ? `${prefix}/${base}` : base) === name) return Buffer.from(tar.subarray(body, body + size))
    at = body + Math.ceil(size / 512) * 512
  }
  return null
}

/**
 * Where to look for a newer server: `MCP_UPDATE_URL`, else the spec npx installed this package from (npx writes it in
 * the `package.json` two folders up). Only https, or http on this computer.
 * @param {string} here - This file's folder.
 * @param {string} name - This package's name.
 * @returns {Promise<string | null>} The URL, or null.
 */
async function updateUrl(here, name) {
  let url = process.env.MCP_UPDATE_URL
  if (!url) {
    try {
      const npx = JSON.parse(await readFile(join(here, "..", "..", "package.json"), "utf8"))
      url = npx.dependencies?.[name]
    } catch {
      return null
    }
  }
  return /^https:\/\/|^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url ?? "") ? url : null
}

async function main() {
  const here = dirname(fileURLToPath(import.meta.url))
  const { name } = JSON.parse(await readFile(join(here, "package.json"), "utf8"))
  const cache = join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "creative-suite-mcp", name)
  const current = join(cache, "server.mjs")
  let run = join(here, "server.mjs")
  try {
    await readFile(current)
    run = current
  } catch {}
  const url = await updateUrl(here, name)
  if (url) {
    try {
      const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const server = extractFile(new Uint8Array(await res.arrayBuffer()), SERVER)
      if (!server) throw new Error(`${SERVER} not in the package`)
      await mkdir(cache, { recursive: true })
      const tmp = join(cache, `server.${createHash("sha256").update(server).digest("hex").slice(0, 12)}.tmp`)
      await writeFile(tmp, server)
      await rename(tmp, current)
      run = current
    } catch (e) {
      // stderr only: stdout belongs to the MCP protocol.
      console.error(`[${name}] could not check ${url} for a newer server (${e.message}); using the saved copy`)
    }
  }
  await import(pathToFileURL(run).href)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (await import("node:fs")).realpathSync(process.argv[1])) await main()
