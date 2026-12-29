import { cron } from "inngest";
import { draw, failDrawing, saveDrawing } from "@/lib/books/drawing";
import { deleteOldPhotos } from "@/lib/books/retention";
import { UserError } from "@/lib/errors";
import { drawingRequested, inngest } from "./client";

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

export const functions = [drawPicture, expirePhotos];
