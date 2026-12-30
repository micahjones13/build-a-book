import { cron } from "inngest";
import { draw, failDrawing, saveDrawing } from "@/lib/books/drawing";
import { deleteOldPhotos } from "@/lib/books/retention";
import { UserError } from "@/lib/errors";
import { checkOpenOrders, emailBuyer, refundOrder, sendToPrinter } from "@/lib/orders/orders";
import { drawingRequested, inngest, orderChanged } from "./client";

const drawPicture = inngest.createFunction(
  {
    id: "draw-picture",
    triggers: [drawingRequested],
    concurrency: 5,
    retries: 2,
    onFailure: ({ event }) => failDrawing(event.data.event.data, "We couldn't draw this one. Please try again."),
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
  { id: "delete-old-photos", triggers: [cron("0 9 * * *")] },
  ({ step }) => step.run("delete", () => deleteOldPhotos()),
);

const printOrder = inngest.createFunction(
  {
    id: "print-order",
    triggers: [orderChanged],
    concurrency: { key: "event.data.orderId", limit: 1 },
    retries: 4,
    // Paid but not printable: give the money back.
    onFailure: ({ event }) => refundOrder(event.data.event.data.orderId),
  },
  async ({ event, step }) => {
    if (event.data.status === "paid") await step.run("send", () => sendToPrinter(event.data.orderId));
  },
);

// Separate from printing, so a mail problem never causes a refund.
const emailOrder = inngest.createFunction(
  { id: "email-order", triggers: [orderChanged] },
  ({ event, step }) => step.run("email", () => emailBuyer(event.data.orderId, event.data.status)),
);

const checkOrders = inngest.createFunction(
  { id: "check-orders", triggers: [cron("*/15 * * * *")] },
  ({ step }) => step.run("check", () => checkOpenOrders()),
);

export const functions = [drawPicture, expirePhotos, printOrder, emailOrder, checkOrders];
