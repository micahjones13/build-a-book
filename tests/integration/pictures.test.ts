import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import OpenAI from "openai";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { db } from "@/db";
import { books, characters, orders, pages, usageEvents, user } from "@/db/schema";
import { ADULT_CONSENT, photoConsent } from "@/lib/consent";
import { confirmAdult } from "@/lib/consent-records";
import { enqueueDrawings, type DrawingJob } from "@/inngest/client";
import * as ai from "@/lib/ai";
import { FakeIllustrator, FakeStoryteller } from "@/lib/ai/fake";
import { OpenAIIllustrator } from "@/lib/ai/openai-illustrator";
import * as commands from "@/lib/books/commands";
import { draw, failDrawing, saveDrawing } from "@/lib/books/drawing";
import { webVersion } from "@/lib/books/files";
import * as pictures from "@/lib/books/pictures";
import { preparePdf } from "@/lib/books/print";
import { loadBook, loadVersions } from "@/lib/books/queries";
import { deleteOldPhotos } from "@/lib/books/retention";
import { getFile } from "@/lib/storage";

vi.mock("@/inngest/client", () => ({ enqueueDrawings: vi.fn(), announceOrder: vi.fn(), announceProblem: vi.fn() }));
vi.mock("@/lib/ai", async (original) => {
  const real = await original<typeof ai>();
  return { ...real, illustrator: vi.fn(real.illustrator) };
});

const owner = `test-${randomUUID()}`;
let photo: Buffer;
let bookId: string;
const load = async () => (await loadBook(owner, bookId))!;

/** The jobs handed to the queue since last asked. */
function queued(): DrawingJob[] {
  const jobs = vi.mocked(enqueueDrawings).mock.calls.flatMap(([batch]) => batch);
  vi.mocked(enqueueDrawings).mockClear();
  return jobs;
}
async function work(job: DrawingJob) {
  const result = await draw(job);
  if (result) await saveDrawing(job, result);
}
async function clear() {
  for (const b of await db.query.books.findMany({ where: eq(books.userId, owner) })) await commands.deleteBook(owner, b.id);
  await db.delete(usageEvents).where(eq(usageEvents.userId, owner));
}

beforeAll(async () => {
  photo = await sharp({ create: { width: 40, height: 40, channels: 3, background: "#2b7a4b" } }).jpeg().toBuffer();
  await db.insert(user).values({ id: owner, name: "Test", email: `${owner}@example.com` });
  await confirmAdult(owner, ADULT_CONSENT);
});
beforeEach(async () => {
  vi.restoreAllMocks();
  vi.mocked(enqueueDrawings).mockReset().mockResolvedValue(undefined);
  await clear();
  bookId = await commands.createBook(owner);
  await commands.addCharacter(owner, bookId, { name: "Bun", type: "toy", pronouns: "he/him", note: "" }, photo, photoConsent("toy"));
  await commands.writeStory(owner, bookId, { theme: "space", ageRange: "4-6", idea: "", dedication: "" });
  await commands.approveStory(owner, bookId);
});
afterAll(async () => {
  await clear();
  await db.delete(user).where(eq(user.id, owner));
});

async function withSheet() {
  await pictures.drawCharacters(owner, bookId);
  await Promise.all(queued().map(work));
  await pictures.approveSheet(owner, bookId, (await load()).cast[0].id);
}
async function withPictures() {
  await withSheet();
  await wholeBook();
  for (const job of queued()) await work(job);
}
/** Every page, as if the book had been paid for. */
async function wholeBook() {
  await pictures.drawBook(owner, bookId);
  await pictures.drawRest(owner, bookId);
}

test("only the first look is drawn free, and paying draws the rest", async () => {
  await withSheet();
  await expect(pictures.drawRest(owner, bookId)).rejects.toThrow("moved on");
  await pictures.drawBook(owner, bookId);
  const free = queued();
  expect(free).toHaveLength(3);
  await Promise.all(free.map(work));
  let book = await load();
  expect(book.status).toBe("preview");
  expect(book.pages.filter((p) => p.selectedIllustrationId).map((p) => p.number)).toEqual([0, 1, 2]);
  await expect(pictures.retryPages(owner, bookId)).rejects.toThrow("moved on");
  await expect(preparePdf(owner, bookId, "book")).rejects.toThrow("moved on");

  // A first look can be redrawn without unlocking anything.
  await pictures.redrawPage(owner, bookId, 1, "");
  await work(queued()[0]);
  expect((await load()).status).toBe("preview");

  // Someone who has paid isn't stopped by the daily limit, and a repeat draws nothing twice.
  await db.insert(usageEvents).values({ userId: owner, kind: "test", model: "test", costMicros: 9_000_000 });
  await pictures.drawRest(owner, bookId);
  await pictures.drawRest(owner, bookId);
  const rest = queued();
  expect(rest).toHaveLength(8);
  await Promise.all(rest.map(work));
  book = await load();
  expect(book.status).toBe("ready");
  await pictures.drawRest(owner, bookId);
  expect(queued()).toHaveLength(0);
});

test("a refund stops the drawing, and a second order picks up where it left off", async () => {
  await withSheet();
  await wholeBook();
  const jobs = queued();
  for (const job of jobs.slice(0, 5)) await work(job); // the first look and two more
  const late = (await draw(jobs[5]))!;
  await pictures.stopDrawing(bookId);
  expect(await load()).toMatchObject({ status: "preview", wholeBook: false });
  expect(await draw(jobs[6])).toBeNull(); // still queued: skipped, so never paid for
  await saveDrawing(jobs[5], late); // already being drawn: thrown away
  await expect(getFile(late.key)).rejects.toThrow();

  await pictures.drawRest(owner, bookId);
  const rest = queued();
  expect(rest).toHaveLength(6);
  await Promise.all(rest.map(work));
  expect((await load()).status).toBe("ready");
  await pictures.stopDrawing(bookId); // a finished book is left alone
  expect((await load()).status).toBe("ready");
});

test("the words of a finished book can be fixed, and are checked with the whole story", async () => {
  await expect(commands.editFinished(owner, bookId, 1, "Too early")).rejects.toThrow("moved on");
  await withPictures();
  const before = (await load()).pages[1];
  const isSuitable = vi.spyOn(FakeStoryteller.prototype, "isSuitable");
  await commands.editFinished(owner, bookId, 1, " Bun waved hello. ");
  await commands.editFinished(owner, bookId, "title", "Bun Says Hello");
  await commands.editFinished(owner, bookId, "dedication", "For Ana");
  const book = await load();
  expect(book).toMatchObject({ title: "Bun Says Hello", dedication: "For Ana", status: "ready" });
  expect(book.pages[1]).toMatchObject({ text: "Bun waved hello.", selectedIllustrationId: before.selectedIllustrationId });
  expect(isSuitable.mock.lastCall![0]).toContain("For Ana");
  expect(isSuitable.mock.lastCall![0]).toContain("Bun waved hello.");

  await expect(commands.editFinished(owner, bookId, 2, "UNSUITABLE")).rejects.toThrow("children's book");
  await expect(commands.editFinished(owner, bookId, 2, "Bun 😀")).rejects.toThrow("😀");
  await expect(commands.editFinished(owner, bookId, 2, " ")).rejects.toThrow("some words");
  await expect(commands.editFinished(owner, bookId, 0, "The cover")).rejects.toThrow("couldn't find");
  await expect(commands.editFinished(owner, bookId, "userId", "me")).rejects.toThrow();
  await expect(commands.editFinished("someone-else", bookId, 2, "Hi")).rejects.toThrow("couldn't find");
  expect((await load()).pages[2].text).toBe(book.pages[2].text);
});

test("the book waits for approved characters, then finishes when every page is drawn", async () => {
  await expect(pictures.drawBook(owner, bookId)).rejects.toThrow("approve every character");
  await withSheet();
  await wholeBook();
  const jobs = queued();
  expect(jobs).toHaveLength(11);
  await work(jobs[0]);
  expect((await load()).status).toBe("illustrating");
  // The rest finish at the same moment; exactly one of them must complete the book.
  await Promise.all(jobs.slice(1).map(work));
  const book = await load();
  expect(book.status).toBe("ready");
  expect(book.pages.every((p) => p.selectedIllustrationId && p.drawState === "idle")).toBe(true);
});

test("one failed page is retried without redrawing the finished ones", async () => {
  await withSheet();
  await wholeBook();
  const [unlucky, ...rest] = queued();
  for (const job of rest) await work(job);
  await failDrawing(unlucky, "We couldn't draw this one.");
  expect((await load()).status).toBe("illustrating");

  const drawScene = vi.spyOn(FakeIllustrator.prototype as unknown as { draw(): Promise<unknown> }, "draw");
  await pictures.retryPages(owner, bookId);
  const retry = queued();
  expect(retry.map((j) => j.targetId)).toEqual([unlucky.targetId]);
  await work(retry[0]);
  expect(drawScene).toHaveBeenCalledTimes(1);
  expect((await load()).status).toBe("ready");
  // The original job turning up late changes nothing and pays for nothing.
  expect(await draw(unlucky)).toBeNull();
});

test("saving twice keeps one version and its files", async () => {
  await withSheet();
  await wholeBook();
  const [job] = queued();
  const result = (await draw(job))!;
  await saveDrawing(job, result);
  await saveDrawing(job, result);
  const book = await load();
  expect((await loadVersions(book)).get(job.targetId)).toHaveLength(1);
  await getFile(result.key);
  await getFile(webVersion(result.key));
});

test("redrawing keeps the old version, which can be chosen again", async () => {
  await withPictures();
  const before = (await load()).pages[3];
  await pictures.redrawPage(owner, bookId, 3, "Make the moon bigger");
  await expect(pictures.redrawPage(owner, bookId, 3, "")).rejects.toThrow("already drawing");
  const [job] = queued();
  expect(job.change).toBe("Make the moon bigger");
  await work(job);
  expect((await load()).pages[3].selectedIllustrationId).toBe(job.jobId);
  await pictures.chooseVersion(owner, bookId, 3, before.selectedIllustrationId!);
  expect((await load()).pages[3].selectedIllustrationId).toBe(before.selectedIllustrationId);
  // A picture from another page is not a version of this one.
  await expect(pictures.chooseVersion(owner, bookId, 4, before.selectedIllustrationId!)).rejects.toThrow("couldn't find");
});

test("redraws are limited, and unsuitable notes are refused without using one", async () => {
  await withPictures();
  await expect(pictures.redrawPage(owner, bookId, 1, "UNSUITABLE")).rejects.toThrow("children's book");
  expect((await load()).redraws).toBe(0);
  await pictures.redrawPage(owner, bookId, 1, "");
  await pictures.redrawPage(owner, bookId, 2, "");
  await expect(pictures.redrawPage(owner, bookId, 3, "")).rejects.toThrow("used all the redraws");
  // One fails on our side, so it is given back, once.
  const [job] = queued();
  await failDrawing(job, "We couldn't draw this one.");
  await failDrawing(job, "We couldn't draw this one.");
  expect((await load()).redraws).toBe(1);
  await pictures.redrawPage(owner, bookId, 3, "");

  // Redraws past the free ones were paid for, so the daily limit doesn't apply.
  await db.insert(usageEvents).values({ userId: owner, kind: "test", model: "test", costMicros: 9_000_000 });
  await db.update(books).set({ redrawsAllowed: 7 }).where(eq(books.id, bookId));
  await pictures.redrawPage(owner, bookId, 4, "a bigger moon");
  await db.update(books).set({ redraws: 1 }).where(eq(books.id, bookId));
  await expect(pictures.redrawPage(owner, bookId, 5, "")).rejects.toThrow("today's limit");
});

test("a new sheet replaces the old file and needs approving again", async () => {
  await withSheet();
  const old = (await load()).cast[0];
  await pictures.redrawSheet(owner, bookId, old.id, "");
  await work(queued()[0]);
  const fresh = (await load()).cast[0];
  expect(fresh.sheetApproved).toBe(false);
  await getFile(fresh.sheetKey!);
  await expect(getFile(old.sheetKey!)).rejects.toThrow();
});

test("deleting a book mid-drawing leaves no files behind but still counts the cost", async () => {
  await withSheet();
  await pictures.drawBook(owner, bookId);
  const [job] = queued();
  const result = (await draw(job))!;
  await commands.deleteBook(owner, bookId);
  // Put the file back, as if the upload had landed just after the delete.
  const { putFile } = await import("@/lib/storage");
  await putFile(result.key, Buffer.from("late"), "image/png");
  await saveDrawing(job, result);
  await expect(getFile(result.key)).rejects.toThrow();
  expect(await db.query.usageEvents.findMany({ where: eq(usageEvents.userId, owner) })).not.toHaveLength(0);
});

test("a queue outage leaves pages ready to retry, not stuck", async () => {
  await withSheet();
  vi.mocked(enqueueDrawings).mockRejectedValueOnce(new Error("queue down"));
  await expect(pictures.drawBook(owner, bookId)).rejects.toThrow("queue down");
  queued(); // forget the batch that was never sent
  expect((await load()).pages.filter((p) => p.drawState === "failed")).toHaveLength(3);
  await pictures.retryPages(owner, bookId);
  expect(queued()).toHaveLength(3);
});

test("free first looks are limited, even if the books are deleted, until one is bought", async () => {
  const looks = () => db.$count(usageEvents, and(eq(usageEvents.userId, owner), eq(usageEvents.kind, "first_look")));
  await pictures.drawCharacters(owner, bookId);
  await failDrawing(queued()[0], "We couldn't draw this one.");
  await pictures.drawCharacters(owner, bookId); // trying again is the same first look
  expect(await looks()).toBe(1);

  await db.insert(usageEvents).values(Array.from({ length: 4 }, () => ({ userId: owner, kind: "first_look", model: "none", costMicros: 0 })));
  await commands.deleteBook(owner, bookId);
  expect(await looks()).toBe(5);
  await expect(commands.createBook(owner)).rejects.toThrow("5 free first looks");

  const order = { userId: owner, title: "", address: {} as never, shippingOption: "MAIL", bookCents: 1, shippingCents: 1, totalCents: 2 };
  await db.insert(orders).values({ ...order, status: "refunded" });
  await expect(commands.createBook(owner)).rejects.toThrow("5 free first looks");
  await db.insert(orders).values({ ...order, status: "paid" });
  await expect(commands.createBook(owner)).resolves.toBeDefined();
  await db.delete(orders).where(eq(orders.userId, owner));
});

test("pictures still being drawn count toward the daily limit", async () => {
  await withSheet();
  await db.insert(usageEvents).values({ userId: owner, kind: "test", model: "test", costMicros: 2_900_000 });
  await expect(pictures.drawBook(owner, bookId)).rejects.toThrow("today's limit"); // 2.90 + 3 x 0.065 > 3
  expect((await load()).status).toBe("approved");
  await db.update(usageEvents).set({ costMicros: 2_700_000 }).where(and(eq(usageEvents.userId, owner), eq(usageEvents.kind, "test")));
  await pictures.drawBook(owner, bookId);
  await expect(commands.createBook(owner)).resolves.toBeDefined();
});

test("a finished book downloads, is reused, and is remade when a picture changes", async () => {
  await expect(preparePdf(owner, bookId, "book")).rejects.toThrow("moved on"); // not finished yet
  await withPictures();
  await expect(preparePdf(owner, bookId, "book")).rejects.toThrow("ordered and approved");
  await db.update(books).set({ canDownload: true }).where(eq(books.id, bookId));
  const first = await preparePdf(owner, bookId, "book");
  const response = await fetch(first);
  expect(response.headers.get("content-disposition")).toMatch(/^attachment; filename="[a-z0-9-]+\.pdf"$/);
  expect((await response.text()).startsWith("%PDF")).toBe(true);
  const file = (url: string) => new URL(url).pathname;
  expect(file(await preparePdf(owner, bookId, "book"))).toBe(file(first));

  await pictures.redrawPage(owner, bookId, 2, "");
  await work(queued()[0]);
  expect(file(await preparePdf(owner, bookId, "book"))).not.toBe(file(first));
  expect((await fetch(first)).status).toBe(404); // the old copy is gone

  await expect(preparePdf("someone-else", bookId, "book")).rejects.toThrow("couldn't find");
  await expect(preparePdf(owner, bookId, "../photos")).rejects.toThrow();
  expect((await fetch(first.split("?")[0])).status).toBe(403); // no signature
});

test("characters we cannot print are caught while the words can still change", async () => {
  await commands.reopenStory(owner, bookId);
  await commands.editTitle(owner, bookId, "Bun 😀");
  await expect(commands.approveStory(owner, bookId)).rejects.toThrow("😀");
  expect((await load()).status).toBe("story_ready");
});

test("photos are deleted after 30 days, drawings are not", async () => {
  await withSheet();
  const { id, photoKey, sheetKey } = (await load()).cast[0];
  const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
  await db.update(characters).set({ photoUploadedAt: daysAgo(29) }).where(eq(characters.id, id));
  await deleteOldPhotos();
  await getFile(photoKey!);
  await db.update(characters).set({ photoUploadedAt: daysAgo(31) }).where(eq(characters.id, id));
  await deleteOldPhotos();
  await expect(getFile(photoKey!)).rejects.toThrow();
  await getFile(sheetKey!);
  expect((await load()).cast[0].photoKey).toBeNull();
});

test("no character's name reaches the picture service", async () => {
  const sent: string[] = [];
  const png = (await sharp({ create: { width: 16, height: 16, channels: 3, background: "red" } }).png().toBuffer()).toString("base64");
  const client = new OpenAI({ apiKey: "test", maxRetries: 0, fetch: async (_, init) => {
    sent.push(JSON.parse(String(init?.body)).prompt);
    return Response.json({ created: 0, data: [{ b64_json: png }] });
  } });
  vi.mocked(ai.illustrator).mockImplementation(() => new OpenAIIllustrator(client));

  // Nora is in the book but not in this picture's references.
  await db.insert(characters).values({ bookId, name: "Nora", type: "child", pronouns: "she/her", sheetKey: "unused" });
  await db.update(characters).set({ note: "bun belongs to nora" }).where(and(eq(characters.bookId, bookId), eq(characters.name, "Bun")));
  await pictures.drawCharacters(owner, bookId);
  const [sheet] = queued();
  await work(sheet);
  await db.update(characters).set({ drawState: "drawing", drawJobId: sheet.jobId }).where(eq(characters.id, sheet.targetId));
  await draw({ ...sheet, change: "make bun look like nora's drawing" });

  const page = (await load()).pages[0];
  const jobId = randomUUID();
  await db.update(pages).set({ brief: "Bun naps on Nora's bed at night.", characterIds: [sheet.targetId], drawState: "drawing", drawJobId: jobId }).where(eq(pages.id, page.id));
  await draw({ ...sheet, kind: "page", targetId: page.id, jobId });

  expect(sent).toHaveLength(3);
  expect(sent.join("\n")).not.toMatch(/\b(nora|bun)\b/i);
  expect(sent[1]).toContain("the toy look like the child's drawing");
  expect(sent[2]).toContain("Scene: the toy naps on the child's bed at night.");
  expect(sent[2]).toContain("Reference image 1 is the toy");
});
