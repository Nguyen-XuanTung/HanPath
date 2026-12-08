import { defineConfig, devices } from "@playwright/test";

// Keep builds from other worktrees out of this test run.
const port = 43193;
const baseURL = `http://127.0.0.1:${port}`;
const runId = process.env.HANPATH_E2E_RUN_ID ??= `${Date.now()}-${process.pid}`;
if (!/^\d+-\d+$/.test(runId)) throw new Error("Invalid E2E run directory");

export default defineConfig({
  outputDir: `test-results/${runId}`,
  testDir: "./tests/e2e",
  timeout: 60000,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: `playwright-report/${runId}` }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure"
  },
  projects: [
    {
      name: "chromium-desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }
    }
  ],
  webServer: {
    command: `node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60000
  }
});
