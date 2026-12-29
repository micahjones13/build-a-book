import { defineConfig } from "@playwright/test";

const url = "http://localhost:3100";

// Runs against a production build: `npm run build` first.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 45_000,
  use: { baseURL: url, actionTimeout: 8_000, channel: process.env.CI ? undefined : "chrome", trace: "retain-on-failure" },
  webServer: {
    command: "npx next start -p 3100",
    url,
    // Never spends money, whatever .env.local says.
    env: { APP_URL: url, AI_MODE: "fake", AI_ENABLED: "on" },
  },
});
