/// <reference types="vitest/config" />
import { readFile } from "node:fs/promises"
import { defineConfig, transformWithOxc, type Plugin } from "vite"
import { mcpDevRoute } from "./design-system/lib/mcp-dev-route.ts"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { VitePWA } from "vite-plugin-pwa"
import path from "path"

/**
 * "/" is the only page and its chunk is lazy, so the browser would otherwise only discover it after
 * the entry script has downloaded and run. Preloading it (and the chunks it imports) in index.html
 * lets it download in parallel with the entry. Same-origin, so the CSP is unaffected.
 */
const preloadSorterPage = (): Plugin => ({
  name: "preload-sorter-page",
  transformIndexHtml: {
    order: "post",
    handler(html, ctx) {
      const chunk = Object.values(ctx.bundle ?? {}).find(c => c.type === "chunk" && c.name === "SorterPage")
      if (!chunk || chunk.type !== "chunk") return
      return [chunk.fileName, ...chunk.imports]
        .filter(file => !html.includes(`/${file}"`)) // Vite already preloads the entry's own imports
        .map(file => ({
          tag: "link",
          attrs: { rel: "modulepreload", crossorigin: true, href: `/${file}` },
          injectTo: "head" as const
        }))
    }
  }
})

/**
 * Serves a TypeScript file as a classic (non-module) script at `url`, in dev and in the build. For
 * `theme-init`, which must run before first paint: a module script is deferred, and the CSP forbids inline
 * scripts. The file has no imports, so compiling it alone is enough.
 * @param url - Where the script is served, e.g. "/theme-init.js".
 * @param source - The TypeScript file.
 * @returns The plugin.
 */
const classicScript = (url: string, source: string): Plugin => {
  const compile = async () => (await transformWithOxc(await readFile(source, "utf8"), source, { lang: "ts" })).code
  return {
    name: "classic-script",
    configureServer(server) {
      server.middlewares.use(url, (_req, res, next) => {
        compile()
          .then(code => {
            res.setHeader("Content-Type", "text/javascript")
            res.end(code)
          })
          .catch(next)
      })
    },
    async generateBundle() {
      this.emitFile({ type: "asset", fileName: url.slice(1), source: await compile() })
    }
  }
}

/**
 * Ships the project's own LICENSE and NOTICE next to the built app (Apache 2.0, section 4); the bundled packages'
 * licenses go to THIRD-PARTY-LICENSES.md through `build.license`.
 * @returns The plugin.
 */
const licenseFiles = (): Plugin => ({
  name: "license-files",
  async generateBundle() {
    for (const fileName of ["LICENSE", "NOTICE"])
      this.emitFile({ type: "asset", fileName, source: await readFile(fileName, "utf8") })
  }
})

export default defineConfig(() => ({
  plugins: [
    // Dev: /mcp serves the same package as production, so Settings > MCP only ever points at <origin>/mcp.
    mcpDevRoute(import.meta.dirname, "scripts/build-mcp.ts"),
    react(),
    tailwindcss(),
    preloadSorterPage(),
    classicScript("/theme-init.js", "src/app/theme-init.ts"),
    licenseFiles(),
    VitePWA({
      // A new service worker waits until the user accepts it in the update banner, so an open
      // page never runs against a half-swapped set of chunks. No skipWaiting/clientsClaim.
      registerType: "prompt",
      // Registered from pwa.store.ts via `virtual:pwa-register` so no inline
      // <script> is injected — keeps it compatible with the strict CSP.
      injectRegister: false,
      manifest: {
        id: "/",
        name: "NATA — Local Photo & Video Sorter",
        short_name: "NATA",
        description:
          "Sort local photos and videos into folders fast with keyboard shortcuts. Runs entirely in your browser, with no uploads.",
        lang: "en",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "any",
        categories: ["photo", "utilities"],
        // One window owns the open project: launching the installed app focuses it.
        launch_handler: { client_mode: "navigate-existing" },
        theme_color: "#1C1C1C",
        background_color: "#1C1C1C",
        icons: [
          { src: "/pwa-192x192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/pwa-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/pwa-maskable-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
        ],
        screenshots: [
          {
            src: "/screenshots/wide.png",
            sizes: "1280x800",
            type: "image/png",
            form_factor: "wide",
            label: "NATA sorting a folder"
          },
          {
            src: "/screenshots/narrow.png",
            sizes: "540x960",
            type: "image/png",
            form_factor: "narrow",
            label: "NATA on a phone"
          }
        ]
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,wasm,svg,png,ico,woff2}"],
        // libraw wasm is ~1.3 MB; raise the precache size limit to cover it.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        // Install-dialog images are fetched by the browser, never by the app: keep them out of the precache.
        globIgnores: ["screenshots/**", "mcp"], // the MCP server package (/mcp) is for npx, not the app
        cleanupOutdatedCaches: true,
        navigateFallback: "/index.html",
        // A missing asset must 404, not turn into index.html (the server does the same).
        navigateFallbackDenylist: [/^\/assets\//, /^\/mcp$/, /\.[a-z0-9]+$/i]
      },
      devOptions: {
        enabled: false
      }
    })
  ],
  build: {
    license: { fileName: "THIRD-PARTY-LICENSES.md" },
    rolldownOptions: {
      output: {
        // The entry chunk was 646 kB. The big libraries get their own chunks, which stay cached across
        // app releases. No group for @base-ui: it would pull its lazy-only parts (Settings) into the first load.
        codeSplitting: {
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: "router", test: /node_modules[\\/]react-router[\\/]/ },
            {
              name: "i18n",
              test: /node_modules[\\/](i18next|react-i18next|i18next-browser-languagedetector)[\\/]/
            }
          ]
        }
      }
    }
  },
  optimizeDeps: {
    // Only crawl the app entry; other *.html (design-system previews, graphify-out) are not the app.
    entries: ["index.html"],
    exclude: ["mediainfo.js"]
  },
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") }
  },
  server: {
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp"
    }
  },
  // Unit and integration tests live in each feature's tests/ folder. Playwright
  // specs (tests/e2e-test/*.spec.ts) are not matched, so Vitest never runs them.
  test: {
    projects: [
      ...["unit", "integration"].map(name => ({
        extends: true,
        test: {
          name,
          include: [`src/**/tests/${name}-test/**/*.test.{ts,tsx}`],
          environment: "jsdom",
          setupFiles: ["src/test/setup.ts"],
          restoreMocks: true
        }
      })),
      // The MCP server (mcp/) runs in Node, not in a browser: no jsdom, no React setup.
      {
        extends: true,
        test: { name: "mcp", include: ["mcp/tests/**/*.test.ts"], environment: "node", restoreMocks: true }
      }
    ]
  }
}))
