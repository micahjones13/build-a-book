import { z } from "zod";

// An empty value in .env means "not set".
const optional = z.preprocess((v) => v || undefined, z.string().optional());

const schema = z.object({
  APP_URL: z.url(),
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  SMTP_URL: z.url(),
  EMAIL_FROM: z.string().min(1),
  S3_ENDPOINT: z.url(),
  S3_REGION: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  // "fake" returns canned stories without calling any AI service.
  AI_MODE: z.enum(["live", "fake"]).default("live"),
  // Set to "off" to stop all AI spending at once.
  AI_ENABLED: z.enum(["on", "off"]).default("on"),
  MAX_BOOKS_PER_USER: z.coerce.number().int().positive().default(2),
  MAX_REDRAWS_PER_BOOK: z.coerce.number().int().nonnegative().default(10),
  USER_DAILY_USD: z.coerce.number().positive().default(3),
  SITE_DAILY_USD: z.coerce.number().positive().default(20),
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
});

const result = schema.safeParse(process.env);
if (!result.success) {
  const names = result.error.issues.map((i) => i.path.join(".")).join(", ");
  throw new Error(`Missing or invalid environment variables: ${names}. See .env.example.`);
}

export const env = result.data;
