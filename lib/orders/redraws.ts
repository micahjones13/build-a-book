import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, gt, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { books, redrawPurchases } from "@/db/schema";
import { change } from "@/lib/books/commands";
import { EXTRA_REDRAWS } from "@/lib/books/options";
import { redrawsLeft } from "@/lib/books/redraws";
import { env } from "@/lib/env";
import { UserError } from "@/lib/errors";
import { assertAIEnabled } from "@/lib/limits";
import { report } from "@/lib/report";
import { payments, type Checkout } from "./payments";

const DAILY_PURCHASES = 10;

/** Extra redraws for one book. Returns the payment page's address. */
export async function buyRedraws(buyer: { id: string; email: string }, bookId: string) {
  if (env.ORDER_MODE === "off") throw new UserError("Buying redraws isn't available right now.");
  assertAIEnabled(); // or they couldn't be used
  return change(buyer.id, bookId, ["approved", "illustrating", "preview", "ready"], async (book) => {
    if (redrawsLeft(book) > 0) throw new UserError("You still have redraws left for this book.");
    const today = await db.$count(redrawPurchases, and(eq(redrawPurchases.userId, buyer.id), gt(redrawPurchases.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000))));
    if (today >= DAILY_PURCHASES) throw new UserError("That's a lot of redraws for one day. Please come back tomorrow.");
    const { count: redraws, cents } = EXTRA_REDRAWS;
    const id = randomUUID();
    await db.insert(redrawPurchases).values({ id, bookId: book.id, userId: buyer.id, redraws, cents });
    try {
      const { sessionId, url } = await payments().openRedraws({ id, bookId: book.id, redraws, cents, email: buyer.email });
      await db.update(redrawPurchases).set({ stripeSessionId: sessionId }).where(eq(redrawPurchases.id, id));
      return url;
    } catch (error) {
      await db.delete(redrawPurchases).where(eq(redrawPurchases.id, id));
      throw error;
    }
  });
}

/** Adds the redraws once their payment has arrived. Safe to call any number of times. */
export async function settleRedraws(sessionId: string, checkout: Checkout, paymentFailed = false) {
  const purchase = checkout.orderId ? await db.query.redrawPurchases.findFirst({ where: eq(redrawPurchases.id, checkout.orderId) }) : undefined;
  if (!purchase || purchase.paidAt) return;
  if ((purchase.stripeSessionId ?? sessionId) !== sessionId) throw new Error(`Redraws ${purchase.id} belong to another payment`);
  const unpaid = and(eq(redrawPurchases.id, purchase.id), isNull(redrawPurchases.paidAt));

  if (!checkout.paid) {
    if (checkout.expired || paymentFailed) await db.delete(redrawPurchases).where(unpaid);
    return;
  }
  if (checkout.amountCents !== purchase.cents) throw new Error(`Redraws ${purchase.id} were paid the wrong amount`);
  if (!purchase.bookId) {
    // The book was deleted while they were paying.
    await payments().refund(purchase.id, checkout.paymentId!);
    await db.update(redrawPurchases).set({ paidAt: new Date() }).where(unpaid);
    return report("Redraws were refunded because their book was deleted", undefined, purchase.id);
  }
  const { bookId, redraws } = purchase;
  await db.transaction(async (tx) => {
    const [first] = await tx.update(redrawPurchases).set({ paidAt: new Date(), stripeSessionId: sessionId }).where(unpaid).returning({ id: redrawPurchases.id });
    if (first) await tx.update(books).set({ redrawsAllowed: sql`${books.redrawsAllowed} + ${redraws}` }).where(eq(books.id, bookId));
  });
}

/** Coming back from the payment page, which is often quicker than the payment message. */
export async function confirmRedraws(userId: string, purchaseId: string) {
  if (!z.uuid().safeParse(purchaseId).success) return;
  const purchase = await db.query.redrawPurchases.findFirst({ where: and(eq(redrawPurchases.id, purchaseId), eq(redrawPurchases.userId, userId)) });
  if (purchase?.stripeSessionId && !purchase.paidAt) await settleRedraws(purchase.stripeSessionId, await payments().find(purchase.stripeSessionId));
}

/** Purchases whose payment message may have been missed. */
export const unsettledRedraws = () => db.query.redrawPurchases.findMany({
  where: and(isNull(redrawPurchases.paidAt), isNotNull(redrawPurchases.stripeSessionId), lt(redrawPurchases.createdAt, new Date(Date.now() - 10 * 60 * 1000))),
});
