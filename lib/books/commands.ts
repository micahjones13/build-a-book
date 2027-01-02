import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { books, bookStatus, characters, consents, orders, pages, usageEvents } from "@/db/schema";
import { canMakeBooks } from "@/lib/access";
import { storyteller } from "@/lib/ai";
import type { Story, StoryRequest } from "@/lib/ai/types";
import { photoConsent } from "@/lib/consent";
import { assertAdult } from "@/lib/consent-records";
import { UserError } from "@/lib/errors";
import { assertAIEnabled, assertCanCreateBook, assertCanSpend } from "@/lib/limits";
import { unprintable } from "@/lib/print/text";
import { deleteFiles, deleteFolder, putFile } from "@/lib/storage";
import { AGE_RANGES, CHARACTER_TYPES, LIMITS, MAX_CHARACTERS, MAX_REWRITES, PRONOUNS, SCENE_COUNT, THEMES } from "./options";
import { bookFolder, drawingFiles } from "./files";
import { cleanPhoto } from "./photo";
import { findBook, loadBook, type FullBook } from "./queries";
import { canMove, type BookStatus } from "./status";

const BUSY_MS = 5 * 60 * 1000; // the longest a request may run

const keys = <T extends object>(options: T) => Object.keys(options) as [keyof T & string, ...(keyof T & string)[]];
const required = (what: string, max: number) =>
  z.string().trim().min(1, `Please add ${what}.`).max(max, `Please keep ${what} under ${max} characters.`);
const optional = (what: string, max: number) =>
  z.string().trim().max(max, `Please keep ${what} under ${max} characters.`).transform((v) => v || null);

export const characterInput = z.object({
  name: required("a name", LIMITS.name),
  type: z.enum(keys(CHARACTER_TYPES), "Please choose who or what this is."),
  pronouns: z.enum(PRONOUNS, "Please choose pronouns."),
  note: optional("the note", LIMITS.note),
});
export const setupInput = z.object({
  theme: z.enum(keys(THEMES), "Please pick a theme."),
  ageRange: z.enum(keys(AGE_RANGES), "Please pick an age."),
  idea: optional("your idea", LIMITS.idea),
  dedication: optional("the dedication", LIMITS.dedication),
});

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new UserError(result.error.issues[0].message);
  return result.data;
}

/**
 * Runs one change at a time per book, and only at the right step.
 * This also stops a double click from paying for two stories.
 */
export async function change<T>(userId: string, bookId: string, allowed: BookStatus[], work: (book: FullBook) => Promise<T>): Promise<T> {
  const book = await findBook(userId, bookId);
  if (!book) throw new UserError("We couldn't find that book.");

  const busyUntil = new Date(Date.now() + BUSY_MS);
  const [claimed] = await db.update(books).set({ busyUntil })
    .where(and(eq(books.id, book.id), or(isNull(books.busyUntil), lt(books.busyUntil, new Date()))))
    .returning({ status: books.status });
  if (!claimed) throw new UserError("We're still working on your last change. Please wait a moment.");
  try {
    if (!allowed.includes(claimed.status)) {
      throw new UserError("This book has moved on to another step. Refresh the page to see where it is.");
    }
    return await work((await loadBook(userId, bookId))!);
  } finally {
    await db.update(books).set({ busyUntil: null }).where(and(eq(books.id, book.id), eq(books.busyUntil, busyUntil)));
  }
}

export function move(book: FullBook, to: BookStatus) {
  if (!canMove(book.status, to)) throw new Error(`A book cannot go from ${book.status} to ${to}`);
  return { status: to };
}

/* ---- Books and cast ---- */

/** Everything a person owns that lives outside the database. */
export async function deleteAllFiles(userId: string) {
  for (const { id } of await db.select({ id: books.id }).from(books).where(eq(books.userId, userId))) await deleteFolder(bookFolder(id));
}

export async function createBook(userId: string) {
  if (!(await canMakeBooks(userId))) throw new UserError("Making a book needs a code. Enter yours on the My books page.");
  await assertAdult(userId);
  await assertCanCreateBook(userId);
  const [book] = await db.insert(books).values({ userId }).returning({ id: books.id });
  return book.id;
}

export async function deleteBook(userId: string, bookId: string) {
  await change(userId, bookId, [...bookStatus.enumValues], async (book) => {
    // Still to be finished, or the printer still has to collect the files.
    if (await db.$count(orders, and(eq(orders.bookId, book.id), inArray(orders.status, ["paid", "submitted"])))) {
      throw new UserError("You've paid for this book. You can delete it after a refund, or once printing starts.");
    }
    // Files go first: if this fails the book is still listed and can be retried.
    await deleteFolder(bookFolder(book.id));
    await db.delete(books).where(eq(books.id, book.id));
  });
}

/** Checked before the words are final, while they can still be changed. */
function assertPrintable(text: string) {
  const bad = unprintable(text);
  if (bad.length) throw new UserError(`Our printing font doesn't have ${bad.slice(0, 5).join(" ")}. Please take ${bad.length > 1 ? "them" : "it"} out.`);
}

export async function addCharacter(userId: string, bookId: string, input: unknown, photo: Buffer, agreed: unknown) {
  const character = parse(characterInput, input);
  const wording = photoConsent(character.type)!;
  assertPrintable(character.name);
  await change(userId, bookId, ["draft"], async (book) => {
    await assertAdult(userId);
    // Compared word for word, so nobody is recorded as agreeing to something they weren't shown.
    if (agreed !== wording) throw new UserError("Please read and tick the box about this photo. If you already have, refresh the page and try again.");
    if (book.cast.length >= MAX_CHARACTERS) throw new UserError(`A book can have up to ${MAX_CHARACTERS} characters.`);
    if (book.cast.some((c) => c.name.toLowerCase() === character.name.toLowerCase())) {
      throw new UserError(`There's already a ${character.name} in this book. Please use a different name.`);
    }
    const photoKey = `${bookFolder(book.id)}photos/${randomUUID()}.jpg`;
    await putFile(photoKey, await cleanPhoto(photo), "image/jpeg");
    try {
      await db.transaction(async (tx) => {
        const [{ id }] = await tx.insert(characters).values({ ...character, bookId: book.id, photoKey, photoUploadedAt: new Date() }).returning({ id: characters.id });
        await tx.insert(consents).values({ userId, kind: "photo", wording, bookId: book.id, characterId: id });
      });
    } catch (error) {
      await deleteFiles([photoKey]);
      throw error;
    }
  });
}

export async function removeCharacter(userId: string, bookId: string, characterId: string) {
  await change(userId, bookId, ["draft"], async (book) => {
    const character = book.cast.find((c) => c.id === characterId);
    if (!character) return;
    await deleteFiles([character.photoKey, ...drawingFiles(character.sheetKey)].filter((key) => key !== null));
    await db.delete(characters).where(eq(characters.id, character.id));
  });
}

/* ---- Story ---- */

export const UNSUITABLE_REQUEST = "That doesn't look right for a children's book. Please try different wording.";

/** `paidFor` skips the daily limits, which guard what we give away. */
export async function assistant(userId: string, bookId: string, paidFor = false) {
  if (paidFor) assertAIEnabled();
  else await assertCanSpend(userId);
  return storyteller(async (cost) => {
    await db.insert(usageEvents).values({ userId, bookId, ...cost });
  });
}

function toRequest(book: FullBook): StoryRequest {
  const theme = THEMES[book.theme as keyof typeof THEMES];
  const age = AGE_RANGES[book.ageRange as keyof typeof AGE_RANGES];
  return {
    cast: book.cast.map((c) => ({ name: c.name, type: c.type, pronouns: c.pronouns, note: c.note ?? undefined })),
    theme: `${theme.label} (${theme.hint})`,
    ageRange: age.label,
    pageLength: age.length,
    idea: book.idea ?? undefined,
  };
}

function toStory(book: FullBook): Story {
  const picture = (p: FullBook["pages"][number]) => ({
    brief: p.brief,
    cast: p.characterIds.map((id) => book.cast.findIndex((c) => c.id === id)).filter((i) => i >= 0),
  });
  const [cover, ...scenes] = book.pages;
  return { title: book.title ?? "", cover: picture(cover), scenes: scenes.map((p) => ({ text: p.text, ...picture(p) })) };
}

const storyText = (story: Story) =>
  [story.title, ...story.scenes.map((s) => s.text), story.cover.brief, ...story.scenes.map((s) => s.brief)].join("\n");

/** Everything a reader sees, in order. Words can be fine alone and wrong beside the rest, so edits are checked with this. */
const bookWords = (book: Pick<FullBook, "title" | "dedication"> & { pages: { text: string }[] }) =>
  [book.title, book.dedication, ...book.pages.map((p) => p.text)].filter(Boolean).join("\n");

async function saveStory(book: FullBook, story: Story, extra: Partial<typeof books.$inferInsert>) {
  const row = (number: number, text: string, p: { brief: string; cast: number[] }) => ({
    bookId: book.id, number, text, brief: p.brief, characterIds: p.cast.map((i) => book.cast[i].id),
  });
  await db.transaction(async (tx) => {
    await tx.delete(pages).where(eq(pages.bookId, book.id));
    await tx.insert(pages).values([row(0, "", story.cover), ...story.scenes.map((s, i) => row(i + 1, s.text, s))]);
    await tx.update(books).set({ title: story.title, ...extra }).where(eq(books.id, book.id));
  });
}

function assertCanRewrite(book: FullBook) {
  if (book.rewrites >= MAX_REWRITES) throw new UserError(`AI has rewritten this book ${MAX_REWRITES} times, which is the most we can do. You can still type changes yourself.`);
}
const countRewrite = (book: FullBook) => db.update(books).set({ rewrites: sql`${books.rewrites} + 1` }).where(eq(books.id, book.id));

export async function writeStory(userId: string, bookId: string, input: unknown) {
  const setup = parse(setupInput, input);
  assertPrintable(setup.dedication ?? "");
  await change(userId, bookId, ["draft"], async (book) => {
    if (book.cast.length === 0) throw new UserError("Add at least one character first.");
    assertCanRewrite(book);
    // Saved first, so nothing typed is lost if writing fails.
    await db.update(books).set(setup).where(eq(books.id, book.id));

    const ai = await assistant(userId, book.id);
    const typed = [...book.cast.flatMap((c) => [c.name, c.note]), setup.idea, setup.dedication].filter(Boolean).join("\n");
    if (!(await ai.isSuitable(typed))) throw new UserError(UNSUITABLE_REQUEST);
    await countRewrite(book);
    const story = await ai.write(toRequest({ ...book, ...setup }));
    if (!(await ai.isSuitable(storyText(story)))) throw new UserError("That story didn't pass our checks. Please try again.");
    await saveStory(book, story, move(book, "story_ready"));
  });
}

export async function editTitle(userId: string, bookId: string, title: string) {
  const value = parse(required("a title", LIMITS.title), title);
  await change(userId, bookId, ["story_ready"], async (book) => {
    if (value === book.title) return;
    await db.update(books).set({ title: value }).where(eq(books.id, book.id));
    // Page 0 is the cover. Marking it stale has the new title checked on approval.
    await db.update(pages).set({ briefStale: true }).where(and(eq(pages.bookId, book.id), eq(pages.number, 0)));
  });
}

export async function editPage(userId: string, bookId: string, number: number, text: string) {
  const value = parse(required("some words", LIMITS.pageText), text);
  await change(userId, bookId, ["story_ready"], async (book) => {
    const page = findPage(book, number);
    if (value === page.text) return;
    await db.update(pages).set({ text: value, briefStale: true }).where(eq(pages.id, page.id));
  });
}

export async function requestChange(userId: string, bookId: string, wanted: string, number?: number) {
  const request = parse(required("what you'd like changed", LIMITS.request), wanted);
  await change(userId, bookId, ["story_ready"], async (book) => {
    const page = number === undefined ? undefined : findPage(book, number);
    assertCanRewrite(book);
    const ai = await assistant(userId, book.id);
    if (!(await ai.isSuitable(request))) throw new UserError(UNSUITABLE_REQUEST);
    await countRewrite(book);

    if (page) {
      const scene = await ai.revisePage(toRequest(book), toStory(book), page.number, request);
      const revised = bookWords({ ...book, pages: book.pages.map((p) => (p.id === page.id ? { text: scene.text } : p)) });
      if (!(await ai.isSuitable(`${revised}\n${scene.brief}`))) {
        throw new UserError("That change doesn't look right for a children's book next to the rest of the story. Please try different wording, or check any pages you've edited.");
      }
      await db.update(pages)
        .set({ text: scene.text, brief: scene.brief, briefStale: false, characterIds: scene.cast.map((i) => book.cast[i].id) })
        .where(eq(pages.id, page.id));
    } else {
      const story = await ai.reviseStory(toRequest(book), toStory(book), request);
      if (!(await ai.isSuitable(storyText(story)))) throw new UserError(UNSUITABLE_REQUEST);
      await saveStory(book, story, {});
    }
  });
}

/** Locks the words. Edits are checked with the whole book, and edited pages get a matching picture description. */
export async function approveStory(userId: string, bookId: string) {
  await change(userId, bookId, ["story_ready"], async (book) => {
    assertPrintable([book.title, ...book.pages.map((p) => p.text)].join("\n"));
    const stale = book.pages.filter((p) => p.briefStale);
    const fresh = new Map<number, { brief: string; cast: number[] }>();
    if (stale.length > 0) {
      const ai = await assistant(userId, book.id);
      const story = toStory(book);
      const unsuitable = "Some of your edits don't look right for a children's book, on their own or next to the rest of the story. Please change them and try again.";
      if (!(await ai.isSuitable(bookWords(book)))) throw new UserError(unsuitable);
      const numbers = stale.map((p) => p.number).filter((n) => n > 0);
      if (numbers.length > 0) {
        for (const [n, picture] of await ai.describePictures(toRequest(book), story, numbers)) fresh.set(n, picture);
        // These are about to be drawn, and nobody has read them yet.
        if (!(await ai.isSuitable([...fresh.values()].map((p) => p.brief).join("\n")))) throw new UserError(unsuitable);
      }
    }
    await db.transaction(async (tx) => {
      for (const page of stale) {
        const picture = fresh.get(page.number);
        await tx.update(pages)
          .set({ briefStale: false, ...(picture && { brief: picture.brief, characterIds: picture.cast.map((i) => book.cast[i].id) }) })
          .where(eq(pages.id, page.id));
      }
      await tx.update(books).set(move(book, "approved")).where(eq(books.id, book.id));
    });
  });
}

/** Fixes the words in a finished book. The pictures stay as they are. */
export async function editFinished(userId: string, bookId: string, where: unknown, text: string) {
  const at = parse(z.union([z.enum(["title", "dedication"]), z.number().int()]), where);
  const value = at === "dedication" ? parse(optional("the dedication", LIMITS.dedication), text)
    : parse(at === "title" ? required("a title", LIMITS.title) : required("some words", LIMITS.pageText), text);
  assertPrintable(value ?? "");
  await change(userId, bookId, ["ready"], async (book) => {
    const page = typeof at === "number" ? findPage(book, at) : undefined;
    if (value === (page ? page.text : book[at as "title" | "dedication"])) return;
    const fixed = page ? { ...book, pages: book.pages.map((p) => (p.id === page.id ? { text: value! } : p)) } : { ...book, [at]: value };
    if (!(await (await assistant(userId, book.id)).isSuitable(bookWords(fixed)))) throw new UserError(UNSUITABLE_REQUEST);
    if (page) await db.update(pages).set({ text: value! }).where(eq(pages.id, page.id));
    else await db.update(books).set({ [at]: value }).where(eq(books.id, book.id));
  });
}

export async function reopenStory(userId: string, bookId: string) {
  await change(userId, bookId, ["approved"], async (book) => {
    // Sheets stay valid: they show the characters, not the story.
    await db.update(books).set(move(book, "story_ready")).where(eq(books.id, book.id));
  });
}

/** Back to choosing the cast and theme. The current story is discarded. */
export async function startOver(userId: string, bookId: string) {
  await change(userId, bookId, ["story_ready"], async (book) => {
    assertCanRewrite(book); // or there would be no story to replace this one
    await db.transaction(async (tx) => {
      await tx.delete(pages).where(eq(pages.bookId, book.id));
      await tx.update(books).set({ title: null, ...move(book, "draft") }).where(eq(books.id, book.id));
    });
  });
}

function findPage(book: FullBook, number: number) {
  const page = book.pages.find((p) => p.number === number && number >= 1 && number <= SCENE_COUNT);
  if (!page) throw new UserError("We couldn't find that page.");
  return page;
}
