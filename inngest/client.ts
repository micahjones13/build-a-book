import { eventType, Inngest } from "inngest";
import { z } from "zod";

export const inngest = new Inngest({ id: "build-a-book" });

export const drawingRequested = eventType("drawing/requested", {
  schema: z.object({
    kind: z.enum(["sheet", "page"]),
    /** A character id for a sheet, a page id for a page. */
    targetId: z.string(),
    jobId: z.string(),
    userId: z.string(),
    bookId: z.string(),
    /** What to change about the current version. */
    change: z.string().optional(),
  }),
});

export type DrawingJob = Parameters<typeof drawingRequested.create>[0];

export async function enqueueDrawings(jobs: DrawingJob[]) {
  // The event id makes a repeated send harmless.
  await inngest.send(jobs.map((job) => drawingRequested.create(job, { id: job.jobId })));
}
