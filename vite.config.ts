import { readFile } from "node:fs/promises"
import { defineConfig, transformWithOxc, type Plugin } from "vite"
import { mcpDevRoute } from "./design-system/lib/mcp-dev-route.ts"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { VitePWA } from "vite-plugin-pwa"
import path from "path"

/**
 * The pages' chunks are lazy, so the browser would otherwise only discover them after the entry script has
 * downloaded and run. Preloading the start screen's page and the workspace's page (and the chunks they import)
 * in index.html lets them download in parallel with the entry, so opening a project waits for nothing.
 * Same-origin, so the CSP is unaffected.
 */
const preloadPages = (): Plugin => ({
  name: "preload-pages",
  transformIndexHtml: {
    order: "post",
    handler(html, ctx) {
      const files = new Set<string>()
      for (const chunk of Object.values(ctx.bundle ?? {})) {
        if (chunk.type === "chunk" && (chunk.name === "WelcomePage" || chunk.name === "ProjectPage")) {
          files.add(chunk.fileName)
          for (const file of chunk.imports) files.add(file)
        }
      }
      return [...files]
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
    preloadPages(),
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
        // Install-dialog screenshots (demo photos with EXIF; see docs/UI-Design.md). Same size per form factor.
        screenshots: [
          {
            src: "/screenshots/sort-wide.webp",
            sizes: "1280x800",
            type: "image/webp",
            form_factor: "wide",
            label: "Sorting a folder into Portfolio, To edit, Print and Archive with one key"
          },
          {
            src: "/screenshots/grid-wide.webp",
            sizes: "1280x800",
            type: "image/webp",
            form_factor: "wide",
            label: "Grid view with sort folders, ratings and photo info"
          },
          {
            src: "/screenshots/sort-narrow.webp",
            sizes: "780x1688",
            type: "image/webp",
            form_factor: "narrow",
            label: "One-tap sort bar on a phone"
          },
          {
            src: "/screenshots/grid-narrow.webp",
            sizes: "780x1688",
            type: "image/webp",
            form_factor: "narrow",
            label: "Photo grid on a phone"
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
  }
}))
