import "server-only";
import { and, count, eq, gte, sum } from "drizzle-orm";
import { db } from "@/db";
import { books, usageEvents } from "@/db/schema";
import { env } from "./env";
import { UserError } from "./errors";

async function spentLastDay(userId?: string) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [{ total }] = await db.select({ total: sum(usageEvents.costMicros) }).from(usageEvents)
    .where(and(gte(usageEvents.createdAt, since), userId ? eq(usageEvents.userId, userId) : undefined));
  return Number(total ?? 0) / 1e6;
}

/** Call before any paid AI request. */
export async function assertCanSpend(userId: string) {
  if (env.AI_ENABLED === "off") throw new UserError("Book making is paused right now. Please check back later.");
  const [mine, everyone] = await Promise.all([spentLastDay(userId), spentLastDay()]);
  if (mine >= env.USER_DAILY_USD) throw new UserError("You've reached today's limit. Please come back tomorrow.");
  if (everyone >= env.SITE_DAILY_USD) throw new UserError("We're very busy today. Please try again tomorrow.");
}

export async function assertCanCreateBook(userId: string) {
  const [{ total }] = await db.select({ total: count() }).from(books).where(eq(books.userId, userId));
  if (total >= env.MAX_BOOKS_PER_USER) {
    throw new UserError(`You can have ${env.MAX_BOOKS_PER_USER} books at a time. Delete one to start another.`);
  }
}
