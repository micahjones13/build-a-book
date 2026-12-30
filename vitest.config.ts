import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": import.meta.dirname,
      "server-only": path.resolve(import.meta.dirname, "tests/empty.ts"),
    },
  },
  // Tests must never spend money, whatever .env.local says.
  test: { include: ["tests/**/*.test.ts"], env: { AI_MODE: "fake", MAX_BOOKS_PER_USER: "2", USER_DAILY_USD: "3", SITE_DAILY_USD: "1000", AI_ENABLED: "on", ORDER_MODE: "fake", ORDER_MARKUP_CENTS: "1000", STRIPE_WEBHOOK_SECRET: "whsec_test", BOOK_CODE: "" } },
});
