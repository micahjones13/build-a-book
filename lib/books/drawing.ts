import "server-only";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import { books, characters, illustrations, orders, pages, usageEvents } from "@/db/schema";
import { announceOrder, type DrawingJob } from "@/inngest/client";
import { illustrator } from "@/lib/ai";
import { nameless } from "@/lib/ai/nameless";
import type { Drawing } from "@/lib/ai/types";
import { UserError } from "@/lib/errors";
import { assertAIEnabled } from "@/lib/limits";
import { deleteFiles, getFile, putFile } from "@/lib/storage";
import { bookFolder, drawingFiles, webVersion } from "./files";
import { FREE_PICTURES } from "./options";

// The work behind each drawing job. Requests come from ./pictures.

export type DrawingResult = { key: string; model: string; costMicros: number };

const done = { drawState: "idle", drawJobId: null, drawStartedAt: null, drawError: null } as const;

/** The whole cast, since a picture's description can mention someone who isn't in it. */
async function castOf(bookId: string) {
  const everyone = await db.query.characters.findMany({ where: eq(characters.bookId, bookId), orderBy: [asc(characters.createdAt), asc(characters.id)] });
  const { subjects, hide } = nameless(everyone.map((c) => ({ name: c.name, type: c.type, note: c.note ?? undefined })));
  return { hide, find: (id: string) => {
    const i = everyone.findIndex((c) => c.id === id);
    return i < 0 ? undefined : { who: subjects[i], sheetKey: everyone[i].sheetKey };
  } };
}

/** Draws, records the cost and stores the files. Null means the job is no longer wanted. */
export async function draw(job: DrawingJob): Promise<DrawingResult | null> {
  assertAIEnabled();
  const drawing = job.kind === "sheet" ? await drawSheet(job) : await drawPage(job);
  if (!drawing) return null;

  const { png, model, costMicros } = drawing;
  await db.insert(usageEvents).values({ userId: job.userId, bookId: await existing(job.bookId), kind: `${job.kind}_drawing`, model, costMicros });
  const key = `${bookFolder(job.bookId)}drawings/${job.jobId}.png`;
  await Promise.all([
    putFile(key, png, "image/png"),
    putFile(webVersion(key), await sharp(png).resize(1024, 1024, { withoutEnlargement: true }).webp({ quality: 85 }).toBuffer(), "image/webp"),
  ]);
  return { key, model, costMicros };
}

// A book can be deleted while its picture is being drawn. The cost still counts.
async function existing(bookId: string) {
  return (await db.query.books.findFirst({ where: eq(books.id, bookId), columns: { id: true } }))?.id ?? null;
}

async function drawSheet(job: DrawingJob): Promise<Drawing | null> {
  const character = await db.query.characters.findFirst({ where: and(eq(characters.id, job.targetId), eq(characters.drawJobId, job.jobId)) });
  if (!character) return null;
  if (!character.photoKey) throw new UserError("This photo has been deleted. Please start over and add it again.");
  const cast = await castOf(character.bookId);
  const revision = job.change && character.sheetKey ? { image: await getFile(character.sheetKey), change: cast.hide(job.change, { typed: true }) } : undefined;
  // The user id is random and says nothing about the person.
  return illustrator().drawSheet(await getFile(character.photoKey), cast.find(character.id)!.who, { safetyId: job.userId, revision });
}

async function drawPage(job: DrawingJob): Promise<Drawing | null> {
  const page = await db.query.pages.findFirst({ where: and(eq(pages.id, job.targetId), eq(pages.drawJobId, job.jobId)) });
  if (!page) return null;
  const everyone = await castOf(page.bookId);
  const cast = await Promise.all(page.characterIds.map(async (id) => {
    const character = everyone.find(id);
    if (!character?.sheetKey) throw new Error(`Character ${id} has no sheet`);
    return { who: character.who, sheet: await getFile(character.sheetKey) };
  }));
  const current = job.change && page.selectedIllustrationId
    ? await db.query.illustrations.findFirst({ where: eq(illustrations.id, page.selectedIllustrationId) })
    : undefined;
  const revision = current && job.change ? { image: await getFile(current.imageKey), change: everyone.hide(job.change, { typed: true }) } : undefined;
  return illustrator().drawScene(everyone.hide(page.brief), cast, { safetyId: job.userId, revision });
}

/** Puts a finished drawing in place, or throws it away if nobody wants it any more. */
export async function saveDrawing(job: DrawingJob, result: DrawingResult) {
  if (job.kind === "sheet") return deleteFiles(drawingFiles(await saveSheet(job, result)));
  const { unneeded, finished } = await savePage(job, result);
  await deleteFiles(drawingFiles(unneeded));
  if (finished) await tellBuyers(job.bookId);
}

/** Lets anyone who has paid know that their book is ready to check. */
async function tellBuyers(bookId: string) {
  const waiting = await db.select({ id: orders.id }).from(orders).where(and(eq(orders.bookId, bookId), eq(orders.status, "paid"), isNull(orders.approvedAt)));
  for (const { id } of waiting) await announceOrder(id, "ready");
}

/** Returns the file to delete: the sheet this one replaces, or this one. */
async function saveSheet(job: DrawingJob, { key }: DrawingResult): Promise<string | null> {
  return db.transaction(async (tx) => {
    const [character] = await tx.select().from(characters).where(eq(characters.id, job.targetId)).for("update");
    if (character?.sheetKey === key) return null; // a repeat of a save that worked
    if (character?.drawJobId !== job.jobId) return key;
    await tx.update(characters).set({ sheetKey: key, sheetApproved: false, ...done }).where(eq(characters.id, character.id));
    return character.sheetKey;
  });
}

/** Returns the file to delete, if any, and whether this picture completed the book. */
async function savePage(job: DrawingJob, { key, model, costMicros }: DrawingResult): Promise<{ unneeded: string | null; finished: boolean }> {
  return db.transaction(async (tx) => {
    // Locking the book makes the last two pages finish one after the other,
    // so exactly one of them sees that the book is complete.
    const [book] = await tx.select({ status: books.status, wholeBook: books.wholeBook }).from(books).where(eq(books.id, job.bookId)).for("update");
    const [page] = await tx.select().from(pages).where(eq(pages.id, job.targetId));
    if (page?.drawJobId !== job.jobId) {
      const saved = await tx.query.illustrations.findFirst({ where: eq(illustrations.id, job.jobId) });
      // A repeat of a save that worked: the news may not have gone out.
      return { unneeded: saved ? null : key, finished: !!saved && book?.status === "ready" };
    }
    await tx.insert(illustrations).values({ id: job.jobId, pageId: page.id, imageKey: key, note: job.change ?? null, model, costMicros });
    await tx.update(pages).set({ selectedIllustrationId: job.jobId, ...done }).where(eq(pages.id, page.id));
    let finished = false;
    if (book?.status === "illustrating") {
      const missing = await tx.select({ number: pages.number }).from(pages).where(and(eq(pages.bookId, job.bookId), isNull(pages.selectedIllustrationId)));
      const status = missing.length === 0 ? "ready" : !book.wholeBook && missing.every((p) => p.number >= FREE_PICTURES) ? "preview" : undefined;
      finished = status === "ready";
      if (status) await tx.update(books).set({ status }).where(eq(books.id, job.bookId));
    }
    return { unneeded: null, finished };
  });
}

export async function failDrawing(job: DrawingJob, message: string) {
  const failed = { ...done, drawState: "failed" as const, drawError: message };
  // There is already a picture, so this was a redraw. It didn't happen, so it doesn't count.
  const [target] = job.kind === "sheet"
    ? await db.update(characters).set(failed).where(and(eq(characters.id, job.targetId), eq(characters.drawJobId, job.jobId))).returning({ had: characters.sheetKey })
    : await db.update(pages).set(failed).where(and(eq(pages.id, job.targetId), eq(pages.drawJobId, job.jobId))).returning({ had: pages.selectedIllustrationId });
  if (target?.had) await db.update(books).set({ redraws: sql`${books.redraws} - 1` }).where(eq(books.id, job.bookId));
}
