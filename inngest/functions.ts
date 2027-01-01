import { cron } from "inngest";
import { draw, failDrawing, saveDrawing } from "@/lib/books/drawing";
import { deleteOldPhotos } from "@/lib/books/retention";
import { UserError } from "@/lib/errors";
import { checkOpenOrders, emailBuyer, finishBook, refundOrder, sendToPrinter } from "@/lib/orders/orders";
import { emailOwner, report } from "@/lib/report";
import { drawingRequested, inngest, orderChanged, problemFound } from "./client";

const drawPicture = inngest.createFunction(
  {
    id: "draw-picture",
    triggers: [drawingRequested],
    concurrency: 5,
    retries: 2,
    onFailure: async ({ event, error }) => {
      const job = event.data.event.data;
      await failDrawing(job, "We couldn't draw this one. Please try again.");
      await report("A picture couldn't be drawn", error, job.bookId);
    },
  },
  async ({ event, step }) => {
    // Two steps, so a database hiccup while saving never pays for a second drawing.
    const result = await step.run("draw", async () => {
      try {
        return await draw(event.data);
      } catch (error) {
        // Trying again would only get the same answer.
        if (!(error instanceof UserError)) throw error;
        await failDrawing(event.data, error.message);
        return null;
      }
    });
    if (result) await step.run("save", () => saveDrawing(event.data, result));
  },
);

const expirePhotos = inngest.createFunction(
  {
    id: "delete-old-photos",
    triggers: [cron("0 9 * * *")],
    // The privacy page promises this, so a failure must not go unnoticed.
    onFailure: ({ error }) => report("Old photos weren't deleted", error),
  },
  ({ step }) => step.run("delete", () => deleteOldPhotos()),
);

const printOrder = inngest.createFunction(
  {
    id: "print-order",
    triggers: [orderChanged],
    concurrency: { key: "event.data.orderId", limit: 1 },
    retries: 4,
    // Paid, but we can't finish or print it: give the money back.
    onFailure: ({ event }) => refundOrder(event.data.event.data.orderId),
  },
  async ({ event, step }) => {
    if (event.data.status === "paid") await step.run("finish", () => finishBook(event.data.orderId));
    if (event.data.status === "approved") await step.run("send", () => sendToPrinter(event.data.orderId));
  },
);

// Separate from printing, so a mail problem never causes a refund.
const emailOrder = inngest.createFunction(
  {
    id: "email-order",
    triggers: [orderChanged],
    onFailure: ({ event, error }) => report("An order email wasn't sent", error, event.data.event.data.orderId),
  },
  ({ event, step }) => step.run("email", () => emailBuyer(event.data.orderId, event.data.status)),
);

const checkOrders = inngest.createFunction(
  { id: "check-orders", triggers: [cron("*/15 * * * *")] },
  ({ step }) => step.run("check", () => checkOpenOrders()),
);

const alertOwner = inngest.createFunction(
  // A fault that repeats sends one email an hour, not hundreds.
  { id: "alert-owner", triggers: [problemFound], rateLimit: { key: "event.data.what", limit: 1, period: "1h" } },
  ({ event, step }) => step.run("email", () => emailOwner(event.data.what, event.data.id)),
);

export const functions = [drawPicture, expirePhotos, printOrder, emailOrder, checkOrders, alertOwner];
