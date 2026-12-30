import { defineConfig } from "@playwright/test";

const url = "http://localhost:3100";
const jobs = "http://localhost:8388";

// Runs against a production build: `npm run build` first.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 80_000,
  use: { baseURL: url, actionTimeout: 8_000, channel: process.env.CI ? undefined : "chrome", trace: "retain-on-failure" },
  webServer: [
    {
      command: "npx next start -p 3100",
      url,
      // Never spends money, whatever .env.local says.
      env: { APP_URL: url, AI_MODE: "fake", AI_ENABLED: "on", BOOK_CODE: "", INNGEST_DEV: jobs, SITE_DAILY_USD: "1000", ORDER_MODE: "fake", STRIPE_WEBHOOK_SECRET: "whsec_test" },
    },
    {
      // Its own ports, so it can run beside `npm run dev`.
      command: `npx inngest-cli dev --host 127.0.0.1 --no-discovery --log-level error --port 8388 --connect-gateway-port 8389 --connect-gateway-grpc-port 50152 --connect-executor-grpc-port 50153 -u ${url}/api/inngest`,
      url: `${jobs}/health`,
    },
  ],
});
