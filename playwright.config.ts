import { defineConfig, devices } from "@playwright/test"

// Override with E2E_PORT when another process already holds 4175.
const PORT = Number(process.env.E2E_PORT ?? 4175)

// E2E specs live next to the feature they cover: src/**/tests/e2e-test/*.spec.ts.
// Chromium runs everything: the app requires the File System Access API. WebKit (iPhone 14) only runs
// `*.webkit.spec.ts`, which checks that the app says so cleanly (needs `playwright install webkit`).
const WEBKIT = "**/tests/e2e-test/**/*.webkit.spec.ts"
export default defineConfig({
  testDir: "src",
  testMatch: "**/tests/e2e-test/**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure"
  },
  projects: [
    { name: "chromium", testIgnore: WEBKIT, use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", testMatch: WEBKIT, use: { ...devices["iPhone 14"] } }
  ],
  // Test the production build, served by Vite's preview server.
  webServer: {
    command: `bun run build && bun run preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000
  }
})
