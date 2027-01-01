import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { books, characters, illustrations, orders, pages } from "@/db/schema";
import { enqueueDrawings, type DrawingJob } from "@/inngest/client";
import { env } from "@/lib/env";
import { UserError } from "@/lib/errors";
import { assertAIEnabled, assertCanSpend, assertFreeLook, countFreeLook, PICTURE_USD } from "@/lib/limits";
import { assistant, change, move, UNSUITABLE_REQUEST } from "./commands";
import { isDrawing } from "./draw-state";
import { BOUGHT_REDRAWS, FREE_PICTURES, FREE_REDRAWS, LIMITS } from "./options";
import type { FullBook } from "./queries";
import { redrawsLeft } from "./redraws";

type Target = { id: string; change?: string };

/** Marks the targets as being drawn and hands them to the background jobs. */
async function start(userId: string, book: FullBook, kind: DrawingJob["kind"], targets: Target[], paidFor = false) {
  if (targets.length === 0) return;
  // The daily limits guard what we give away, not what someone has bought.
  if (!paidFor) await assertCanSpend(userId, targets.length * PICTURE_USD);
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

/** Draws one thing again and counts it. If the drawing fails, failDrawing gives the redraw back. */
async function redraw(userId: string, book: FullBook, kind: DrawingJob["kind"], id: string, note: string) {
  if (redrawsLeft(book) <= 0) throw new UserError("You've used all the redraws for this book.");
  // Past the free ones, this was paid for.
  const paidFor = env.ORDER_MODE !== "off" && book.redraws >= FREE_REDRAWS;
  if (paidFor) assertAIEnabled();
  else await assertCanSpend(userId, PICTURE_USD);
  const wanted = await checkNote(userId, book, note, paidFor);
  await start(userId, book, kind, [{ id, change: wanted }], paidFor);
  await db.update(books).set({ redraws: sql`${books.redraws} + 1` }).where(eq(books.id, book.id));
}

async function checkNote(userId: string, book: FullBook, note: string, paidFor: boolean) {
  const text = note.trim();
  if (!text) return undefined;
  if (text.length > LIMITS.request) throw new UserError(`Please keep your note under ${LIMITS.request} characters.`);
  if (!(await (await assistant(userId, book.id, paidFor)).isSuitable(text))) throw new UserError(UNSUITABLE_REQUEST);
  return text;
}

/* ---- Character sheets ---- */

/** Draws every character that has no sheet yet, including ones that failed. */
export async function drawCharacters(userId: string, bookId: string) {
  await change(userId, bookId, ["approved"], async (book) => {
    const waiting = book.cast.filter((c) => !c.sheetKey && !isDrawing(c));
    // A first look starts here. Trying again after a failure is part of the same one.
    const isNew = waiting.some((c) => c.drawState === "idle");
    if (isNew) await assertFreeLook(userId);
    await start(userId, book, "sheet", waiting.map(({ id }) => ({ id })));
    if (isNew) await countFreeLook(userId, book.id);
  });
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
    await redraw(userId, book, "sheet", character.id, note);
  });
}

/* ---- Book pictures ---- */

const undrawn = (book: FullBook) =>
  book.pages.filter((p) => !p.selectedIllustrationId && !isDrawing(p) && (book.wholeBook || p.number < FREE_PICTURES)).map(({ id }) => ({ id }));

/** Draws the free first look, or every page when there is no shop to buy the rest from. */
export async function drawBook(userId: string, bookId: string) {
  await change(userId, bookId, ["approved"], async (book) => {
    if (book.cast.some((c) => !c.sheetKey || !c.sheetApproved || isDrawing(c))) throw new UserError("Please approve every character first.");
    // Checked before the step changes, so a limit leaves the book where it was.
    const wholeBook = env.ORDER_MODE === "off";
    const targets = undrawn({ ...book, wholeBook });
    await assertCanSpend(userId, targets.length * PICTURE_USD);
    await db.update(books).set({ ...move(book, "illustrating"), wholeBook, ...(wholeBook && { redrawsAllowed: FREE_REDRAWS + BOUGHT_REDRAWS }) }).where(eq(books.id, book.id));
    await start(userId, book, "page", targets);
  });
}

/** Draws the pages a buyer has just paid for. Safe to repeat: finished pages are left alone. */
export async function drawRest(userId: string, bookId: string) {
  await change(userId, bookId, ["preview", "illustrating", "ready"], async (book) => {
    if (book.status === "ready") return;
    // Everything may have been drawn already, before a refund and a second order.
    const status = book.pages.every((p) => p.selectedIllustrationId) ? "ready" : "illustrating";
    await db.update(books).set({ status, wholeBook: true }).where(eq(books.id, book.id));
    await start(userId, book, "page", undrawn({ ...book, wholeBook: true }), true);
  });
}

/** After a refund: stops drawing and goes back to the free first look. A finished book stays as it is. */
export async function stopDrawing(bookId: string) {
  await db.transaction(async (tx) => {
    const [book] = await tx.select({ status: books.status, wholeBook: books.wholeBook }).from(books).where(eq(books.id, bookId)).for("update");
    if (book?.status !== "illustrating" || !book.wholeBook) return;
    // Without a job id, pictures still in the queue are skipped and never paid for.
    await tx.update(pages).set({ drawState: "idle", drawJobId: null, drawStartedAt: null, drawError: null })
      .where(and(eq(pages.bookId, bookId), gte(pages.number, FREE_PICTURES)));
    await tx.update(books).set({ status: "preview", wholeBook: false }).where(eq(books.id, bookId));
  });
}

/** Tries again on pages that have no picture and nobody working on them. */
export async function retryPages(userId: string, bookId: string) {
  await change(userId, bookId, ["illustrating"], async (book) => {
    const paidFor = (await db.$count(orders, and(eq(orders.bookId, book.id), eq(orders.status, "paid")))) > 0;
    await start(userId, book, "page", undrawn(book), paidFor);
  });
}

export async function redrawPage(userId: string, bookId: string, number: number, note: string) {
  await change(userId, bookId, ["illustrating", "preview", "ready"], async (book) => {
    const page = findPicture(book, number);
    if (isDrawing(page)) throw new UserError("We're already drawing this one.");
    await redraw(userId, book, "page", page.id, note);
  });
}

export async function chooseVersion(userId: string, bookId: string, number: number, illustrationId: string) {
  await change(userId, bookId, ["illustrating", "preview", "ready"], async (book) => {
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
