import { z } from "zod";

// An empty value in .env means "not set".
const optional = z.preprocess((v) => v || undefined, z.string().optional());

const schema = z.object({
  APP_URL: z.url(),
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  SMTP_URL: z.url(),
  EMAIL_FROM: z.string().min(1),
  // Where to send a note when something breaks.
  ALERT_EMAIL: z.preprocess((v) => v || undefined, z.email().optional()),
  S3_ENDPOINT: z.url(),
  S3_REGION: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  // "fake" returns canned stories without calling any AI service.
  AI_MODE: z.enum(["live", "fake"]).default("live"),
  // Set to "off" to stop all AI spending at once.
  AI_ENABLED: z.enum(["on", "off"]).default("on"),
  // When set, making a book needs this code. Reading the sample never does.
  BOOK_CODE: z.preprocess((v) => v || undefined, z.string().min(8).optional()),
  // Books someone has bought do not count toward these.
  MAX_UNPAID_BOOKS: z.coerce.number().int().positive().default(3),
  FREE_LOOKS_PER_MONTH: z.coerce.number().int().positive().default(5),
  USER_DAILY_USD: z.coerce.number().positive().default(3),
  SITE_DAILY_USD: z.coerce.number().positive().default(20),
  // off: no ordering. fake: everything pretend, for tests. rehearsal: real test
  // payments and real prices, but printing is pretend. sandbox: Lulu's sandbox
  // gets the job too, which needs file storage it can reach from the internet.
  ORDER_MODE: z.enum(["off", "fake", "rehearsal", "sandbox"]).default("off"),
  // Added to the printer's price.
  ORDER_MARKUP_CENTS: z.coerce.number().int().nonnegative().default(1000),
  // This is a demo, so a live key is refused.
  STRIPE_SECRET_KEY: z.preprocess((v) => v || undefined, z.string().regex(/^(sk|rk)_test_/).optional()),
  STRIPE_WEBHOOK_SECRET: optional,
  LULU_CLIENT_KEY: optional,
  LULU_CLIENT_SECRET: optional,
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
}).superRefine((env, ctx) => {
  if (env.ORDER_MODE !== "rehearsal" && env.ORDER_MODE !== "sandbox") return;
  for (const name of ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "LULU_CLIENT_KEY", "LULU_CLIENT_SECRET"] as const) {
    if (!env[name]) ctx.addIssue({ code: "custom", path: [name], message: "Needed for orders" });
  }
});

const result = schema.safeParse(process.env);
if (!result.success) {
  const names = result.error.issues.map((i) => i.path.join(".")).join(", ");
  throw new Error(`Missing or invalid environment variables: ${names}. See .env.example.`);
}

export const env = result.data;
