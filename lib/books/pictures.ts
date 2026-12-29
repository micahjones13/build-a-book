import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { books, characters, illustrations, pages } from "@/db/schema";
import { enqueueDrawings, type DrawingJob } from "@/inngest/client";
import { env } from "@/lib/env";
import { UserError } from "@/lib/errors";
import { assertCanSpend, PICTURE_USD } from "@/lib/limits";
import { assistant, change, move, UNSUITABLE_REQUEST } from "./commands";
import { isDrawing } from "./draw-state";
import { LIMITS } from "./options";
import type { FullBook } from "./queries";

type Target = { id: string; change?: string };

/** Marks the targets as being drawn and hands them to the background jobs. */
async function start(userId: string, book: FullBook, kind: DrawingJob["kind"], targets: Target[]) {
  if (targets.length === 0) return;
  await assertCanSpend(userId, targets.length * PICTURE_USD);
  const jobs = targets.map((t) => ({ kind, targetId: t.id, change: t.change, jobId: randomUUID(), userId, bookId: book.id }));
  const table = kind === "sheet" ? characters : pages;
  await db.transaction(async (tx) => {
    for (const job of jobs) {
      await tx.update(table).set({ drawState: "drawing", drawJobId: job.jobId, drawStartedAt: new Date(), drawError: null }).where(eq(table.id, job.targetId));
    }
  });
  try {
    await enqueueDrawings(jobs);
  } catch (error) {
    // Nothing will draw these, so don't leave them looking busy.
    await db.update(table).set({ drawState: "failed", drawJobId: null, drawStartedAt: null, drawError: "We couldn't start drawing. Please try again." })
      .where(inArray(table.drawJobId, jobs.map((j) => j.jobId)));
    throw error;
  }
}

/** Counts one repeat against the book's limit. */
async function countRedraw(book: FullBook) {
  if (book.redraws >= env.MAX_REDRAWS_PER_BOOK) throw new UserError(`You've used all ${env.MAX_REDRAWS_PER_BOOK} redraws for this book.`);
  await db.update(books).set({ redraws: sql`${books.redraws} + 1` }).where(eq(books.id, book.id));
}

async function checkNote(userId: string, book: FullBook, note: string) {
  const text = note.trim();
  if (!text) return undefined;
  if (text.length > LIMITS.request) throw new UserError(`Please keep your note under ${LIMITS.request} characters.`);
  if (!(await (await assistant(userId, book.id)).isSuitable(text))) throw new UserError(UNSUITABLE_REQUEST);
  return text;
}

/* ---- Character sheets ---- */

/** Draws every character that has no sheet yet, including ones that failed. */
export async function drawCharacters(userId: string, bookId: string) {
  await change(userId, bookId, ["approved"], (book) =>
    start(userId, book, "sheet", book.cast.filter((c) => !c.sheetKey && !isDrawing(c)).map(({ id }) => ({ id }))));
}

export async function approveSheet(userId: string, bookId: string, characterId: string) {
  await change(userId, bookId, ["approved"], async (book) => {
    const character = findCharacter(book, characterId);
    if (!character.sheetKey || isDrawing(character)) throw new UserError("This character isn't ready yet.");
    await db.update(characters).set({ sheetApproved: true, drawState: "idle", drawError: null }).where(eq(characters.id, character.id));
  });
}

export async function redrawSheet(userId: string, bookId: string, characterId: string, note: string) {
  await change(userId, bookId, ["approved"], async (book) => {
    const character = findCharacter(book, characterId);
    if (isDrawing(character)) throw new UserError("We're already drawing this one.");
    if (!character.photoKey) throw new UserError("This photo has been deleted, so we can't draw it again.");
    const wanted = await checkNote(userId, book, note);
    await assertCanSpend(userId, PICTURE_USD);
    await countRedraw(book);
    await start(userId, book, "sheet", [{ id: character.id, change: wanted }]);
  });
}

/* ---- Book pictures ---- */

export async function drawBook(userId: string, bookId: string) {
  await change(userId, bookId, ["approved"], async (book) => {
    if (book.cast.some((c) => !c.sheetKey || !c.sheetApproved || isDrawing(c))) throw new UserError("Please approve every character first.");
    // Checked before the step changes, so a limit leaves the book where it was.
    await assertCanSpend(userId, book.pages.length * PICTURE_USD);
    await db.update(books).set(move(book, "illustrating")).where(eq(books.id, book.id));
    await start(userId, book, "page", book.pages.map(({ id }) => ({ id })));
  });
}

/** Tries again on pages that have no picture and nobody working on them. */
export async function retryPages(userId: string, bookId: string) {
  await change(userId, bookId, ["illustrating"], (book) =>
    start(userId, book, "page", book.pages.filter((p) => !p.selectedIllustrationId && !isDrawing(p)).map(({ id }) => ({ id }))));
}

export async function redrawPage(userId: string, bookId: string, number: number, note: string) {
  await change(userId, bookId, ["illustrating", "ready"], async (book) => {
    const page = findPicture(book, number);
    if (isDrawing(page)) throw new UserError("We're already drawing this one.");
    const wanted = await checkNote(userId, book, note);
    await assertCanSpend(userId, PICTURE_USD);
    await countRedraw(book);
    await start(userId, book, "page", [{ id: page.id, change: wanted }]);
  });
}

export async function chooseVersion(userId: string, bookId: string, number: number, illustrationId: string) {
  await change(userId, bookId, ["illustrating", "ready"], async (book) => {
    const page = findPicture(book, number);
    const [version] = await db.select({ id: illustrations.id }).from(illustrations)
      .where(and(eq(illustrations.id, illustrationId), eq(illustrations.pageId, page.id)));
    if (!version) throw new UserError("We couldn't find that picture.");
    await db.update(pages).set({ selectedIllustrationId: version.id }).where(eq(pages.id, page.id));
  });
}

function findCharacter(book: FullBook, id: string) {
  const character = book.cast.find((c) => c.id === id);
  if (!character) throw new UserError("We couldn't find that character.");
  return character;
}

function findPicture(book: FullBook, number: number) {
  const page = book.pages.find((p) => p.number === number);
  if (!page?.selectedIllustrationId) throw new UserError("That picture isn't ready yet.");
  return page;
}
