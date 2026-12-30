import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { env } from "./env";
import { UserError } from "./errors";

const MAX_TRIES = 10;
const digest = (text: string) => createHash("sha256").update(text.trim().toLowerCase()).digest();

/**
 * Whether this person may start books. Today a code unlocks it. Selling books
 * would add a second way in: a paid order sets the same thing.
 */
export async function canMakeBooks(userId: string) {
  if (!env.BOOK_CODE) return true;
  const [row] = await db.select({ allowed: user.canMakeBooks }).from(user).where(eq(user.id, userId));
  return row?.allowed ?? false;
}

export async function redeemCode(userId: string, code: string) {
  if (!env.BOOK_CODE) return;
  // Counted before checking, in one statement, so parallel guesses all count.
  const counted = await db.update(user).set({ codeTries: sql`${user.codeTries} + 1` })
    .where(and(eq(user.id, userId), lt(user.codeTries, MAX_TRIES))).returning({ id: user.id });
  if (counted.length === 0) throw new UserError("That's too many tries with this account.");
  if (!timingSafeEqual(digest(code), digest(env.BOOK_CODE))) throw new UserError("That code didn't work. Please check it and try again.");
  await db.update(user).set({ canMakeBooks: true }).where(eq(user.id, userId));
}
