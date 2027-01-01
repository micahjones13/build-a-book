import "server-only";
import { randomUUID } from "node:crypto";
import { APIError } from "better-auth/api";
import { and, count, desc, eq, gt, inArray, isNotNull, isNull, lt, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { books, bookStatus, orders, redrawPurchases, user } from "@/db/schema";
import { announceOrder } from "@/inngest/client";
import { change } from "@/lib/books/commands";
import { isDrawing } from "@/lib/books/draw-state";
import { orderFolder } from "@/lib/books/files";
import { BOUGHT_REDRAWS } from "@/lib/books/options";
import { drawRest, stopDrawing } from "@/lib/books/pictures";
import { makePdf } from "@/lib/books/print";
import type { BookStatus } from "@/lib/books/status";
import { sendEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { UserError } from "@/lib/errors";
import { assertAIEnabled } from "@/lib/limits";
import { report } from "@/lib/report";
import { copyFile, deleteFolder, signedUrl } from "@/lib/storage";
import { ADDRESS_LIMITS, HELP_EMAIL, SHIPPING_LABELS, STATES, type Quote } from "./options";
import { payments } from "./payments";
import { printer } from "./printer";
import { settleRedraws, unsettledRedraws } from "./redraws";

export type Order = typeof orders.$inferSelect;
type Status = Order["status"];

const OPEN: Status[] = ["paid", "submitted", "in_production"];
const DAILY_ORDERS = 10;
// Bought after the free first look. A book finished earlier can be bought too.
const FOR_SALE: BookStatus[] = ["preview", "ready"];
export const orderingEnabled = env.ORDER_MODE !== "off";

const line = (what: string, max: number) =>
  z.string().trim().min(1, `Please add ${what}.`).max(max, `The printer allows up to ${max} characters for ${what}.`);
export const addressInput = z.object({
  name: line("a name", ADDRESS_LIMITS.name),
  street1: line("a street address", ADDRESS_LIMITS.street),
  street2: z.string().trim().max(ADDRESS_LIMITS.street, `The printer allows up to ${ADDRESS_LIMITS.street} characters per address line.`).transform((v) => v || undefined),
  city: line("a city", ADDRESS_LIMITS.city),
  stateCode: z.enum(STATES, "Please choose a state."),
  postcode: z.string().trim().regex(/^\d{5}(-\d{4})?$/, "Please check the ZIP code."),
  phone: z.string().trim().regex(/^\+?[\d\s\-.()]{8,20}$/, "Please check the phone number."),
});

function parseAddress(input: unknown) {
  const result = addressInput.safeParse(input);
  if (!result.success) throw new UserError(result.error.issues[0].message);
  return result.data;
}

/* ---- Buying ---- */

/** Prices to one address, our share included. */
export async function getQuotes(userId: string, bookId: string, input: unknown): Promise<Quote[]> {
  assertOpen();
  const address = parseAddress(input);
  return change(userId, bookId, FOR_SALE, () => price(address));
}

async function price(address: z.infer<typeof addressInput>) {
  const quotes = await printer().quotes(address);
  if (quotes.length === 0) throw new UserError("The printer can't ship to that address.");
  return quotes.map((q) => ({ ...q, bookCents: q.bookCents + env.ORDER_MARKUP_CENTS }));
}

/** Saves the order and returns the payment page's address. */
export async function placeOrder(buyer: { id: string; email: string }, bookId: string, input: unknown, option: string, shownCents: number) {
  assertOpen();
  const address = parseAddress(input);
  return change(buyer.id, bookId, FOR_SALE, async (book) => {
    if (book.status === "preview") assertAIEnabled(); // or the rest couldn't be drawn
    const [{ today }] = await db.select({ today: count() }).from(orders)
      .where(and(eq(orders.userId, buyer.id), gt(orders.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000))));
    if (today >= DAILY_ORDERS) throw new UserError("That's a lot of orders for one day. Please come back tomorrow.");

    // Priced again here, since the browser could send any amount.
    const quote = (await price(address)).find((q) => q.option === option);
    if (!quote) throw new UserError("That shipping option isn't available any more. Please check the prices again.");
    const totalCents = quote.bookCents + quote.shippingCents;
    if (totalCents !== shownCents) throw new UserError("The price has changed. Please check the prices again.");

    const id = randomUUID();
    try {
      await db.insert(orders).values({
        id, bookId: book.id, userId: buyer.id, title: book.title ?? "", address, shippingOption: option,
        bookCents: quote.bookCents, shippingCents: quote.shippingCents, totalCents,
      });
      const { sessionId, url } = await payments().open({ id, bookId: book.id, email: buyer.email, ...quote, shippingLabel: SHIPPING_LABELS[option] ?? option });
      await db.update(orders).set({ stripeSessionId: sessionId }).where(eq(orders.id, id));
      return url;
    } catch (error) {
      await db.delete(orders).where(eq(orders.id, id));
      throw error;
    }
  });
}

function assertOpen() {
  if (!orderingEnabled) throw new UserError("Ordering isn't available right now.");
}

/* ---- After paying ---- */

/**
 * Brings an order in line with its payment. Safe to call any number of times,
 * in any order: it reads the payment's current state rather than trusting the
 * message that prompted it.
 */
export async function checkPayment(sessionId: string, paymentFailed = false) {
  const checkout = await payments().find(sessionId);
  const order = checkout.orderId ? await findById(checkout.orderId) : undefined;
  if (!order) return settleRedraws(sessionId, checkout, paymentFailed); // or deleted, or not one of ours
  if ((order.stripeSessionId ?? sessionId) !== sessionId) throw new Error(`Order ${order.id} belongs to another payment`);

  if (checkout.paid) {
    if (checkout.amountCents !== order.totalCents) throw new Error(`Order ${order.id} was paid the wrong amount`);
    await db.transaction(async (tx) => {
      const moved = await setStatus(order.id, ["awaiting_payment"], "paid", { stripeSessionId: sessionId, stripePaymentId: checkout.paymentId }, tx);
      if (moved && order.bookId) await addRedraws(order.bookId, BOUGHT_REDRAWS, tx);
    });
    // Announced even if it was already paid: an earlier announcement may have failed.
    if ((await findById(order.id))?.status === "paid") await announceOrder(order.id, "paid");
  } else if (checkout.expired || paymentFailed) {
    await setStatus(order.id, ["awaiting_payment"], "canceled");
  }
}

/** Has the rest of a paid book drawn. */
export async function finishBook(orderId: string) {
  const order = await findById(orderId);
  if (order?.status !== "paid" || order.approvedAt) return;
  if (!order.bookId || !order.userId) throw new Error("The book was deleted before it could be finished");
  await drawRest(order.userId, order.bookId);
  // Nothing was left to draw, so no picture will bring the news.
  const book = await db.query.books.findFirst({ where: eq(books.id, order.bookId), columns: { status: true } });
  if (book?.status === "ready") await announceOrder(order.id, "ready");
}

/** The buyer has checked the finished book. Keeps the exact files they approved and has them printed. */
export async function approveOrder(userId: string, orderId: string) {
  const order = await findOrder(userId, orderId);
  if (!order?.bookId) throw new UserError("We couldn't find that order.");
  await change(userId, order.bookId, ["ready"], async (book) => {
    // Read again: an earlier click may have got here first.
    const now = await findById(order.id);
    if (now?.status !== "paid") throw new UserError("This order can't be sent to print. Refresh the page to see where it is.");
    if (now.approvedAt) return;
    if (book.pages.some(isDrawing)) throw new UserError("A picture is still being drawn. Please wait for it, then check it.");
    for (const file of ["interior", "cover"] as const) await copyFile(await makePdf(book, file), `${orderFolder(book.id, order.id)}${file}.pdf`);
    await db.transaction(async (tx) => {
      await tx.update(orders).set({ approvedAt: new Date() }).where(and(eq(orders.id, order.id), eq(orders.status, "paid")));
      await tx.update(books).set({ canDownload: true }).where(eq(books.id, book.id));
    });
  });
  await announceOrder(order.id, "approved"); // if this fails, checkOpenOrders sends it again
}

/** Gives a buyer their money back, any time before they approve the book. Once per account; after that they write to us. */
export async function refundBuyer(userId: string, orderId: string) {
  const order = await findOrder(userId, orderId);
  if (!order?.bookId) throw new UserError("We couldn't find that order.");
  const { bookId } = order;
  // The same lock as approving, so a book can't be both printed and refunded.
  await change(userId, bookId, [...bookStatus.enumValues], async () => {
    const now = await findById(order.id);
    if (now?.status !== "paid" || now.approvedAt) throw new UserError("This order can't be refunded here any more. Refresh the page to see where it is.");
    if (await hasUsedRefund(userId)) throw new UserError(`You've already used your one-click refund. Email ${HELP_EMAIL} and we'll help.`);
    await payments().refund(now.id, now.stripePaymentId!);
    await db.transaction(async (tx) => {
      if (await setStatus(now.id, ["paid"], "refunded", { buyerRefundAt: new Date() }, tx)) await addRedraws(bookId, -BOUGHT_REDRAWS, tx);
    });
    await stopUnpaidDrawing(bookId);
  });
  await announceOrder(order.id, "refunded");
}

export const hasUsedRefund = async (userId: string) =>
  (await db.$count(orders, and(eq(orders.userId, userId), isNotNull(orders.buyerRefundAt)))) > 0;

/** Someone may have paid for a second copy, which still needs its pages. */
async function stopUnpaidDrawing(bookId: string) {
  if ((await db.$count(orders, and(eq(orders.bookId, bookId), eq(orders.status, "paid")))) === 0) await stopDrawing(bookId);
}

/** A book's order that is paid for and waiting for the buyer to approve it. */
export const findOrderToApprove = (userId: string, bookId: string) =>
  db.query.orders.findFirst({ where: and(eq(orders.bookId, bookId), eq(orders.userId, userId), eq(orders.status, "paid"), isNull(orders.approvedAt)) });

/** Sends an approved order to print, once. */
export async function sendToPrinter(orderId: string) {
  const order = await findById(orderId);
  if (order?.status !== "paid" || !order.approvedAt) return;
  if (!order.bookId) throw new Error("The book was deleted before it could be printed");
  // An earlier try may have reached the printer without us hearing back.
  let printJobId = await printer().find(order.id);
  if (!printJobId) {
    const folder = orderFolder(order.bookId, order.id);
    const [interiorUrl, coverUrl] = await Promise.all(["interior", "cover"].map((file) => signedUrl(`${folder}${file}.pdf`, 2 * 24 * 60 * 60)));
    printJobId = await printer().submit({ orderId, address: order.address, option: order.shippingOption, interiorUrl, coverUrl });
  }
  await setStatus(order.id, ["paid"], "submitted", { printJobId });
}

/** Gives the money back for an order that will not be printed. */
export async function refundOrder(orderId: string) {
  const order = await findById(orderId);
  if (!order || !OPEN.includes(order.status)) return;
  if (order.status === "paid") {
    const printJobId = await printer().find(order.id);
    if (printJobId) return void (await setStatus(order.id, ["paid"], "submitted", { printJobId }));
  }
  await payments().refund(order.id, order.stripePaymentId!);
  if (await setStatus(order.id, OPEN, "refunded")) {
    await deleteOrderFiles(order);
    if (order.bookId) await stopUnpaidDrawing(order.bookId);
    await announceOrder(order.id, "refunded");
    await report("An order was refunded because the book couldn't be made", undefined, order.id);
  }
}

/** Asks the printer how an order is doing. */
export async function checkPrinting(order: Order) {
  if (!order.printJobId || !OPEN.includes(order.status)) return;
  const { state, trackingUrl } = await printer().status(order.printJobId);
  if (state === "canceled") return refundOrder(order.id);
  if (state === order.status) return;
  const changed = await setStatus(order.id, ["submitted", "in_production"], state, { trackingUrl });
  if (changed && state === "shipped") await announceOrder(order.id, "shipped");
}

/** Catches anything a webhook missed. */
export async function checkOpenOrders() {
  const ago = (minutes: number) => new Date(Date.now() - minutes * 60 * 1000);
  const [unpaid, printing, approved, unfinished, redraws] = await Promise.all([
    db.query.orders.findMany({ where: and(eq(orders.status, "awaiting_payment"), lt(orders.createdAt, ago(10))) }),
    db.query.orders.findMany({ where: inArray(orders.status, ["submitted", "in_production"]) }),
    db.query.orders.findMany({ where: and(eq(orders.status, "paid"), isNotNull(orders.approvedAt), lt(orders.approvedAt, ago(10))) }),
    db.select({ id: orders.id }).from(orders).innerJoin(books, eq(orders.bookId, books.id))
      .where(and(eq(orders.status, "paid"), lt(orders.updatedAt, ago(60)), ne(books.status, "ready"))),
    unsettledRedraws(),
  ]);
  for (const order of approved) if (order.approvedAt! < ago(60)) await report("An approved order hasn't reached the printer", undefined, order.id);
  for (const order of unfinished) await report("A paid book hasn't been finished", undefined, order.id);
  const checks = await Promise.allSettled([
    ...redraws.map((r) => checkPayment(r.stripeSessionId!)),
    ...unpaid.filter((o) => o.stripeSessionId).map((o) => checkPayment(o.stripeSessionId!)),
    ...printing.map(checkPrinting),
    ...approved.map((o) => announceOrder(o.id, "approved")),
  ]);
  // One bad order must not hide the rest.
  for (const check of checks) if (check.status === "rejected") await report("An order couldn't be checked", check.reason);
}

const BUYER_REFUND = ["Your refund is on its way", "We've refunded your order in full. It can take 5 to 10 days to show up. Your first look is still in My books."] as const;
const EMAILS = {
  paid: ["Thank you for your order", "We have your payment and are finishing your book, which takes a few minutes. Nothing is printed until you've checked every page and approved it."],
  ready: ["Your book is ready to check", "Every page is drawn. Please look through your book, fix anything you'd like to change, and approve it for printing. If it isn't what you hoped for, you can get a full refund instead."],
  approved: ["Your book is on its way to the printer", "Thank you for checking your book. We're sending it to be printed."],
  shipped: ["Your book has shipped", "Good news: your book has been printed and shipped."],
  refunded: ["Your order was refunded", "We're sorry. We couldn't make your book, so we've refunded you in full."],
} as const;

export async function emailBuyer(orderId: string, status: keyof typeof EMAILS) {
  const [row] = await db.select({ email: user.email, name: user.name, order: orders }).from(orders).innerJoin(user, eq(orders.userId, user.id)).where(eq(orders.id, orderId));
  if (!row) return;
  if (status === "ready" && (row.order.status !== "paid" || row.order.approvedAt)) return; // old news
  const [subject, message] = status === "refunded" && row.order.buyerRefundAt ? BUYER_REFUND : EMAILS[status];
  const tracking = status === "shipped" && row.order.trackingUrl ? `\n\nTrack it here: ${row.order.trackingUrl}` : "";
  await sendEmail(row.email, subject, `Hi ${row.name},\n\n${message}${tracking}\n\nSee your order: ${env.APP_URL}/orders/${orderId}\n\nThis is a demo shop, so nothing was really charged or shipped.`);
}

/* ---- Reading ---- */

export const listOrders = (userId: string) => db.query.orders.findMany({ where: eq(orders.userId, userId), orderBy: desc(orders.createdAt) });

export async function findOrder(userId: string, orderId: string) {
  if (!z.uuid().safeParse(orderId).success) return undefined;
  return db.query.orders.findFirst({ where: and(eq(orders.id, orderId), eq(orders.userId, userId)) });
}

export async function refreshOrder(userId: string, orderId: string) {
  const order = await findOrder(userId, orderId);
  if (!order) throw new UserError("We couldn't find that order.");
  if (order.status === "awaiting_payment" && order.stripeSessionId && env.ORDER_MODE !== "fake") await checkPayment(order.stripeSessionId);
  else await checkPrinting(order);
}

export const hasOpenOrders = async (userId: string) =>
  (await db.$count(orders, and(eq(orders.userId, userId), inArray(orders.status, OPEN)))) > 0;

/** Before an account goes. Orders hold a home address, so finished ones go too. */
export async function removeOrders(userId: string) {
  if (await hasOpenOrders(userId)) {
    throw new APIError("BAD_REQUEST", { message: "You have an order in progress. You can delete your account once it ships, or after a refund." });
  }
  await db.delete(orders).where(eq(orders.userId, userId));
  // One still being paid for stays, so the money can be found and returned.
  await db.delete(redrawPurchases).where(and(eq(redrawPurchases.userId, userId), isNotNull(redrawPurchases.paidAt)));
}

/* ---- Helpers ---- */

const findById = (id: string) => db.query.orders.findFirst({ where: eq(orders.id, id) });

/** Moves an order on only if it is still where we expect. Returns whether it moved. */
async function setStatus(id: string, from: Status[], to: Status, extra: Partial<Order> = {}, on: Pick<typeof db, "update"> = db) {
  const moved = await on.update(orders).set({ ...extra, status: to }).where(and(eq(orders.id, id), inArray(orders.status, from))).returning({ id: orders.id });
  return moved.length > 0;
}

/** More redraws come with a bought book, and go again with a refund. */
async function addRedraws(bookId: string, count: number, on: Pick<typeof db, "update">) {
  await on.update(books).set({ redrawsAllowed: sql`${books.redrawsAllowed} + ${count}` }).where(eq(books.id, bookId));
}

async function deleteOrderFiles(order: Order) {
  if (order.bookId) await deleteFolder(orderFolder(order.bookId, order.id));
}
