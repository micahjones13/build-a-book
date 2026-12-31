import "server-only";
import { randomUUID } from "node:crypto";
import { APIError } from "better-auth/api";
import { and, count, desc, eq, gt, inArray, lt } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { orders, user } from "@/db/schema";
import { announceOrder } from "@/inngest/client";
import { change } from "@/lib/books/commands";
import { orderFolder } from "@/lib/books/files";
import { makePdf } from "@/lib/books/print";
import { sendEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { UserError } from "@/lib/errors";
import { report } from "@/lib/report";
import { copyFile, deleteFolder, signedUrl } from "@/lib/storage";
import { ADDRESS_LIMITS, SHIPPING_LABELS, STATES, type Quote } from "./options";
import { payments } from "./payments";
import { printer } from "./printer";

export type Order = typeof orders.$inferSelect;
type Status = Order["status"];

const OPEN: Status[] = ["paid", "submitted", "in_production"];
const DAILY_ORDERS = 10;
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
  return change(userId, bookId, ["ready"], () => price(address));
}

async function price(address: z.infer<typeof addressInput>) {
  const quotes = await printer().quotes(address);
  if (quotes.length === 0) throw new UserError("The printer can't ship to that address.");
  return quotes.map((q) => ({ ...q, bookCents: q.bookCents + env.ORDER_MARKUP_CENTS }));
}

/** Saves the order and the exact files being bought, then returns the payment page's address. */
export async function placeOrder(buyer: { id: string; email: string }, bookId: string, input: unknown, option: string, shownCents: number) {
  assertOpen();
  const address = parseAddress(input);
  return change(buyer.id, bookId, ["ready"], async (book) => {
    const [{ today }] = await db.select({ today: count() }).from(orders)
      .where(and(eq(orders.userId, buyer.id), gt(orders.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000))));
    if (today >= DAILY_ORDERS) throw new UserError("That's a lot of orders for one day. Please come back tomorrow.");

    // Priced again here, since the browser could send any amount.
    const quote = (await price(address)).find((q) => q.option === option);
    if (!quote) throw new UserError("That shipping option isn't available any more. Please check the prices again.");
    const totalCents = quote.bookCents + quote.shippingCents;
    if (totalCents !== shownCents) throw new UserError("The price has changed. Please check the prices again.");

    const id = randomUUID();
    const folder = orderFolder(book.id, id);
    try {
      for (const file of ["interior", "cover"] as const) await copyFile(await makePdf(book, file), `${folder}${file}.pdf`);
      await db.insert(orders).values({
        id, bookId: book.id, userId: buyer.id, title: book.title ?? "", address, shippingOption: option,
        bookCents: quote.bookCents, shippingCents: quote.shippingCents, totalCents,
      });
      const { sessionId, url } = await payments().open({ id, bookId: book.id, email: buyer.email, ...quote, shippingLabel: SHIPPING_LABELS[option] ?? option });
      await db.update(orders).set({ stripeSessionId: sessionId }).where(eq(orders.id, id));
      return url;
    } catch (error) {
      await db.delete(orders).where(eq(orders.id, id));
      await deleteFolder(folder);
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
  if (!order) return; // deleted, or not one of ours
  if ((order.stripeSessionId ?? sessionId) !== sessionId) throw new Error(`Order ${order.id} belongs to another payment`);

  if (checkout.paid) {
    if (checkout.amountCents !== order.totalCents) throw new Error(`Order ${order.id} was paid the wrong amount`);
    await setStatus(order.id, ["awaiting_payment"], "paid", { stripeSessionId: sessionId, stripePaymentId: checkout.paymentId });
    // Announced even if it was already paid: an earlier announcement may have failed.
    if ((await findById(order.id))?.status === "paid") await announceOrder(order.id, "paid");
  } else if (checkout.expired || paymentFailed) {
    if (await setStatus(order.id, ["awaiting_payment"], "canceled")) await deleteOrderFiles(order);
  }
}

/** Sends a paid order to print, once. */
export async function sendToPrinter(orderId: string) {
  const order = await findById(orderId);
  if (order?.status !== "paid") return;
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
    await announceOrder(order.id, "refunded");
    await report("An order was refunded because it couldn't be printed", undefined, order.id);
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
  const [unpaid, printing, stuck] = await Promise.all([
    db.query.orders.findMany({ where: and(eq(orders.status, "awaiting_payment"), lt(orders.createdAt, new Date(Date.now() - 10 * 60 * 1000))) }),
    db.query.orders.findMany({ where: inArray(orders.status, ["submitted", "in_production"]) }),
    db.query.orders.findMany({ where: and(eq(orders.status, "paid"), lt(orders.createdAt, new Date(Date.now() - 60 * 60 * 1000))) }),
  ]);
  for (const order of stuck) await report("A paid order hasn't reached the printer", undefined, order.id);
  const checks = await Promise.allSettled([
    ...unpaid.filter((o) => o.stripeSessionId).map((o) => checkPayment(o.stripeSessionId!)),
    ...printing.map(checkPrinting),
  ]);
  // One bad order must not hide the rest.
  for (const check of checks) if (check.status === "rejected") await report("An order couldn't be checked", check.reason);
}

const EMAILS = {
  paid: ["Your book is on its way to the printer", "Thank you! We have your payment and are sending your book to be printed."],
  shipped: ["Your book has shipped", "Good news: your book has been printed and shipped."],
  refunded: ["Your order was refunded", "We're sorry. Your book couldn't be printed, so we've refunded you in full."],
} as const;

export async function emailBuyer(orderId: string, status: keyof typeof EMAILS) {
  const [row] = await db.select({ email: user.email, name: user.name, order: orders }).from(orders).innerJoin(user, eq(orders.userId, user.id)).where(eq(orders.id, orderId));
  if (!row) return;
  const [subject, message] = EMAILS[status];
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
    throw new APIError("BAD_REQUEST", { message: "You have a book being printed. You can delete your account once it ships." });
  }
  await db.delete(orders).where(eq(orders.userId, userId));
}

/* ---- Helpers ---- */

const findById = (id: string) => db.query.orders.findFirst({ where: eq(orders.id, id) });

/** Moves an order on only if it is still where we expect. Returns whether it moved. */
async function setStatus(id: string, from: Status[], to: Status, extra: Partial<Order> = {}) {
  const moved = await db.update(orders).set({ ...extra, status: to }).where(and(eq(orders.id, id), inArray(orders.status, from))).returning({ id: orders.id });
  return moved.length > 0;
}

async function deleteOrderFiles(order: Order) {
  if (order.bookId) await deleteFolder(orderFolder(order.bookId, order.id));
}
