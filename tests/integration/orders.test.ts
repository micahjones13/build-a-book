import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import Stripe from "stripe";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { POST } from "@/app/api/webhooks/stripe/route";
import { db } from "@/db";
import { books, characters, illustrations, orders, pages, user } from "@/db/schema";
import { announceOrder, announceProblem } from "@/inngest/client";
import * as commands from "@/lib/books/commands";
import { orderFolder } from "@/lib/books/files";
import * as shop from "@/lib/orders/orders";
import { payments, type Checkout } from "@/lib/orders/payments";
import { printer, toStatus } from "@/lib/orders/printer";
import { fileExists, putFile } from "@/lib/storage";

vi.mock("@/inngest/client", () => ({ enqueueDrawings: vi.fn(), announceOrder: vi.fn(), announceProblem: vi.fn() }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));

const buyer = { id: `test-${randomUUID()}`, email: `${randomUUID()}@example.com` };
const address = { name: "Sam Reader", street1: "1 Main St", street2: "", city: "Albany", stateCode: "NY", postcode: "12207", phone: "518-555-0100" };
const TOTAL = 1791 + 1000 + 604;
let bookId: string;

beforeAll(async () => {
  await db.insert(user).values({ id: buyer.id, name: "Sam", email: buyer.email });
  bookId = await commands.createBook(buyer.id);
  // A finished book, made directly to keep these tests about ordering.
  const png = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#2b7a4b" } }).png().toBuffer();
  const imageKey = `books/${bookId}/drawings/${randomUUID()}.png`;
  await putFile(imageKey, png, "image/png");
  await db.insert(characters).values({ bookId, name: "Bun", type: "toy", pronouns: "he/him" });
  for (let number = 0; number <= 10; number++) {
    const [page] = await db.insert(pages).values({ bookId, number, text: number ? `Page ${number}.` : "", brief: "Bun naps." }).returning();
    const [picture] = await db.insert(illustrations).values({ pageId: page.id, imageKey, model: "fake", costMicros: 0 }).returning();
    await db.update(pages).set({ selectedIllustrationId: picture.id }).where(eq(pages.id, page.id));
  }
  await db.update(books).set({ status: "ready", title: "Bun Naps" }).where(eq(books.id, bookId));
  // The first order makes the print files, which takes seconds on a busy machine. Later ones reuse them.
  await place();
}, 60_000);
beforeEach(async () => {
  vi.restoreAllMocks();
  vi.mocked(announceOrder).mockReset().mockResolvedValue(undefined);
  await db.delete(orders).where(eq(orders.userId, buyer.id));
});
afterAll(async () => {
  await db.delete(orders).where(eq(orders.userId, buyer.id));
  await commands.deleteBook(buyer.id, bookId);
  await db.delete(user).where(eq(user.id, buyer.id));
});

const read = async () => (await shop.listOrders(buyer.id))[0];
async function place() {
  await shop.placeOrder(buyer, bookId, address, "MAIL", TOTAL);
  return read();
}
async function paid() {
  const order = await place();
  await shop.checkPayment(order.stripeSessionId!);
  return read();
}
const checkout = (order: shop.Order, change: Partial<Checkout>) =>
  vi.spyOn(payments(), "find").mockResolvedValue({ orderId: order.id, amountCents: order.totalCents, paid: false, expired: false, paymentId: null, ...change });

test("prices include our share, and the browser cannot change them", async () => {
  const [cheapest] = await shop.getQuotes(buyer.id, bookId, address);
  expect(cheapest.bookCents + cheapest.shippingCents).toBe(TOTAL);
  await expect(shop.placeOrder(buyer, bookId, address, "MAIL", 100)).rejects.toThrow("price has changed");
  await expect(shop.placeOrder(buyer, bookId, address, "TELEPORT", TOTAL)).rejects.toThrow("isn't available");
  await expect(shop.getQuotes(buyer.id, bookId, { ...address, postcode: "abc" })).rejects.toThrow("ZIP");
  await expect(shop.getQuotes("someone-else", bookId, address)).rejects.toThrow("couldn't find");
  expect(await read()).toBeUndefined();
});

test("nothing is printed until the payment is confirmed", async () => {
  const order = await place();
  const submit = vi.spyOn(printer(), "submit");
  await shop.sendToPrinter(order.id);
  expect(submit).not.toHaveBeenCalled();
  expect(await fileExists(`${orderFolder(bookId, order.id)}interior.pdf`)).toBe(true);

  // Paid by a slow method: complete, but the money has not arrived.
  checkout(order, { paid: false });
  await shop.checkPayment(order.stripeSessionId!);
  expect((await read()).status).toBe("awaiting_payment");
});

test("repeated payment messages and jobs print one book", async () => {
  const order = await place();
  const submit = vi.spyOn(printer(), "submit");
  await Promise.all([1, 2, 3].map(() => shop.checkPayment(order.stripeSessionId!)));
  expect((await read()).status).toBe("paid");
  await shop.sendToPrinter(order.id);
  await shop.sendToPrinter(order.id);
  await shop.checkPayment(order.stripeSessionId!); // a late repeat
  expect(submit).toHaveBeenCalledTimes(1);
  expect((await read()).status).toBe("submitted");
});

test("a print job made by an attempt we never heard back from is reused", async () => {
  const order = await paid();
  vi.spyOn(printer(), "find").mockResolvedValue("job-from-before");
  const submit = vi.spyOn(printer(), "submit");
  const refund = vi.spyOn(payments(), "refund");
  await shop.refundOrder(order.id); // retries ran out, but the book is in fact printing
  expect(refund).not.toHaveBeenCalled();
  expect(submit).not.toHaveBeenCalled();
  expect(await read()).toMatchObject({ status: "submitted", printJobId: "job-from-before" });
});

test("a payment for the wrong amount or another order is refused", async () => {
  const order = await place();
  checkout(order, { paid: true, amountCents: 1 });
  await expect(shop.checkPayment(order.stripeSessionId!)).rejects.toThrow("wrong amount");
  checkout(order, { paid: true });
  await expect(shop.checkPayment("another-session")).rejects.toThrow("another payment");
  expect((await read()).status).toBe("awaiting_payment");
});

test("an expired checkout cancels the order, unless it was already paid", async () => {
  const order = await place();
  checkout(order, { expired: true });
  await shop.checkPayment(order.stripeSessionId!);
  expect((await read()).status).toBe("canceled");
  expect(await fileExists(`${orderFolder(bookId, order.id)}interior.pdf`)).toBe(false);

  await db.delete(orders).where(eq(orders.id, order.id));
  vi.restoreAllMocks();
  const second = await paid();
  checkout(second, { expired: true });
  await shop.checkPayment(second.stripeSessionId!);
  expect((await read()).status).toBe("paid");
});

test("a rejected print job is refunded once", async () => {
  const order = await paid();
  await shop.sendToPrinter(order.id);
  const refund = vi.spyOn(payments(), "refund");
  vi.spyOn(printer(), "status").mockResolvedValue({ state: "canceled" });
  await shop.checkPrinting(await read());
  await shop.checkPrinting(await read());
  expect(refund).toHaveBeenCalledTimes(1);
  expect((await read()).status).toBe("refunded");
  expect(announceOrder).toHaveBeenLastCalledWith(order.id, "refunded");
});

test("shipping is noticed and keeps the tracking link", async () => {
  await shop.sendToPrinter((await paid()).id);
  vi.spyOn(printer(), "status").mockResolvedValue({ state: "shipped", trackingUrl: "https://example.com/t/1" });
  await shop.checkPrinting(await read());
  expect(await read()).toMatchObject({ status: "shipped", trackingUrl: "https://example.com/t/1" });
});

test("a failed checkout leaves no order behind", async () => {
  vi.spyOn(payments(), "open").mockRejectedValue(new Error("Stripe is down"));
  await expect(place()).rejects.toThrow("Stripe is down");
  expect(await read()).toBeUndefined();
});

test("an account waits for its open orders, and takes finished ones with it", async () => {
  const order = await paid();
  expect(await shop.findOrder("someone-else", order.id)).toBeUndefined();
  await expect(shop.removeOrders(buyer.id)).rejects.toThrow("once it ships");
  await db.update(orders).set({ status: "shipped" }).where(eq(orders.id, order.id));
  await shop.removeOrders(buyer.id);
  expect(await read()).toBeUndefined();
});

test("the webhook only accepts messages signed by Stripe", async () => {
  const order = await place();
  const payload = JSON.stringify({ id: "evt_1", object: "event", type: "checkout.session.completed", data: { object: { id: order.stripeSessionId } } });
  const send = (signature: string, body = payload) => POST(new Request("http://localhost/api/webhooks/stripe", { method: "POST", body, headers: { "stripe-signature": signature } }));
  const sign = (secret: string) => Stripe.webhooks.generateTestHeaderString({ payload, secret });

  expect((await send("")).status).toBe(400);
  expect((await send(sign("whsec_wrong"))).status).toBe(400);
  expect((await send(sign("whsec_test"), payload.replace("evt_1", "evt_2"))).status).toBe(400);
  expect((await read()).status).toBe("awaiting_payment");
  expect((await send(sign("whsec_test"))).status).toBe(200);
  expect((await read()).status).toBe("paid");

  // If printing could not be started, Stripe must hear an error so it tries again.
  vi.mocked(announceOrder).mockRejectedValueOnce(new Error("queue down"));
  await expect(send(sign("whsec_test"))).rejects.toThrow("queue down");
});

test("a book can't be deleted while the printer still needs its files", async () => {
  const order = await paid();
  await expect(commands.deleteBook(buyer.id, bookId)).rejects.toThrow("on its way to the printer");
  await shop.sendToPrinter(order.id);
  await expect(commands.deleteBook(buyer.id, bookId)).rejects.toThrow("on its way to the printer");
  expect(await fileExists(`${orderFolder(bookId, order.id)}cover.pdf`)).toBe(true);
});

test("the owner hears about stuck orders and failed checks, without private details", async () => {
  const stuck = await paid();
  await db.update(orders).set({ createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000) }).where(eq(orders.id, stuck.id));
  await shop.checkOpenOrders();
  expect(announceProblem).toHaveBeenCalledWith("A paid order hasn't reached the printer", stuck.id);

  await shop.sendToPrinter(stuck.id);
  vi.mocked(announceProblem).mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(printer(), "status").mockRejectedValue(new Error("Bad address: 1 Main St"));
  await shop.checkOpenOrders();
  expect(announceProblem).toHaveBeenCalledWith("An order couldn't be checked", undefined);
  expect(JSON.stringify(vi.mocked(announceProblem).mock.calls)).not.toContain("Main St");
});

test("reads Lulu's statuses", () => {
  const job = (name: string, tracking_urls?: string[]) => toStatus({ status: { name }, line_items: [{ tracking_urls }] });
  expect(job("UNPAID").state).toBe("submitted");
  expect(job("REJECTED").state).toBe("canceled");
  expect(job("SHIPPED", ["javascript:alert(1)", "https://x.test/1"])).toEqual({ state: "shipped", trackingUrl: "https://x.test/1" });
});
