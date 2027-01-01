import "server-only";
import { and, count, eq, gt, gte, inArray, max, notExists, sum } from "drizzle-orm";
import { db } from "@/db";
import { books, characters, orders, pages, usageEvents } from "@/db/schema";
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

const BOUGHT = ["paid", "submitted", "in_production", "shipped"] as const;
const FIRST_LOOK = "first_look";
const MONTH_MS = 30 * 24 * 60 * 60 * 1000;

export async function assertCanCreateBook(userId: string) {
  const bought = db.select({ id: orders.id }).from(orders).where(and(eq(orders.bookId, books.id), inArray(orders.status, [...BOUGHT])));
  const [{ unpaid }] = await db.select({ unpaid: count() }).from(books).where(and(eq(books.userId, userId), notExists(bought)));
  if (unpaid >= env.MAX_UNPAID_BOOKS) {
    throw new UserError(`You can have ${env.MAX_UNPAID_BOOKS} books on the go at a time. Order one or delete one to start another.`);
  }
  await assertFreeLook(userId);
}

/** Deleting a book doesn't give its free first look back, but buying one starts the count again. */
export async function assertFreeLook(userId: string) {
  const [{ last }] = await db.select({ last: max(orders.createdAt) }).from(orders).where(and(eq(orders.userId, userId), inArray(orders.status, [...BOUGHT])));
  const since = new Date(Math.max(Date.now() - MONTH_MS, last?.getTime() ?? 0));
  const used = await db.$count(usageEvents, and(eq(usageEvents.userId, userId), eq(usageEvents.kind, FIRST_LOOK), gt(usageEvents.createdAt, since)));
  if (used >= env.FREE_LOOKS_PER_MONTH) {
    throw new UserError(`You've used your ${env.FREE_LOOKS_PER_MONTH} free first looks for this month. Order one of your books to get more, or come back later.`);
  }
}

export async function countFreeLook(userId: string, bookId: string) {
  await db.insert(usageEvents).values({ userId, bookId, kind: FIRST_LOOK, model: "none", costMicros: 0 });
}
