import { defineConfig } from "@playwright/test"

// Viewer benchmark (not part of the e2e suite): `BENCH_URL=http://localhost:4300 BENCH_LABEL=baseline bunx playwright test
// -c scripts/bench/bench.config.ts`. See viewer.bench.ts for what it measures and how.
export default defineConfig({
  testDir: ".",
  testMatch: ["viewer.bench.ts", "tiling-probe.ts"],
  workers: 1,
  fullyParallel: false,
  timeout: 20 * 60_000,
  use: { actionTimeout: 30_000 },
  reporter: [["list"]]
})
