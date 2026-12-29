import "server-only";
import { and, count, eq, gte, sum } from "drizzle-orm";
import { db } from "@/db";
import { books, characters, pages, usageEvents } from "@/db/schema";
import { env } from "./env";
import { UserError } from "./errors";

async function spentLastDay(userId?: string) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [{ total }] = await db.select({ total: sum(usageEvents.costMicros) }).from(usageEvents)
    .where(and(gte(usageEvents.createdAt, since), userId ? eq(usageEvents.userId, userId) : undefined));
  return Number(total ?? 0) / 1e6;
}

/** Roughly what one picture costs, rounded up. */
export const PICTURE_USD = 0.065;

/** Pictures asked for but not yet paid for. */
async function drawingNow(userId?: string) {
  const mine = userId ? eq(books.userId, userId) : undefined;
  const [[sheets], [scenes]] = await Promise.all([
    db.select({ n: count() }).from(characters).innerJoin(books, eq(characters.bookId, books.id)).where(and(eq(characters.drawState, "drawing"), mine)),
    db.select({ n: count() }).from(pages).innerJoin(books, eq(pages.bookId, books.id)).where(and(eq(pages.drawState, "drawing"), mine)),
  ]);
  return (sheets.n + scenes.n) * PICTURE_USD;
}

export function assertAIEnabled() {
  if (env.AI_ENABLED === "off") throw new UserError("Book making is paused right now. Please check back later.");
}

/** Call before any paid AI request, with the expected cost if it is more than a few cents. */
export async function assertCanSpend(userId: string, upcomingUsd = 0) {
  assertAIEnabled();
  const [mine, everyone, myQueue, wholeQueue] = await Promise.all([spentLastDay(userId), spentLastDay(), drawingNow(userId), drawingNow()]);
  if (mine + myQueue + upcomingUsd >= env.USER_DAILY_USD) throw new UserError("That would go over today's limit. Please come back tomorrow.");
  if (everyone + wholeQueue + upcomingUsd >= env.SITE_DAILY_USD) throw new UserError("We're very busy today. Please try again tomorrow.");
}

export async function assertCanCreateBook(userId: string) {
  const [{ total }] = await db.select({ total: count() }).from(books).where(eq(books.userId, userId));
  if (total >= env.MAX_BOOKS_PER_USER) {
    throw new UserError(`You can have ${env.MAX_BOOKS_PER_USER} books at a time. Delete one to start another.`);
  }
}
