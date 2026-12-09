import { defineConfig } from "@playwright/test";
export default defineConfig({
 testDir:"../e2e",testMatch:"cinema-journey.spec.ts",timeout:75000,workers:1,reporter:"list",
 outputDir:"../../.cache/han-validation/cinema-e2e",use:{baseURL:"http://127.0.0.1:43217"},
 webServer:{cwd:process.cwd(),command:"node tests/fixtures/cinema-local-server.mjs",url:"http://127.0.0.1:43217",reuseExistingServer:false,timeout:60000}
});
