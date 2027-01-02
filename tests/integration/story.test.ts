import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { db } from "@/db";
import { books, consents, orders, usageEvents, user } from "@/db/schema";
import { ADULT_CONSENT, photoConsent } from "@/lib/consent";
import { confirmAdult } from "@/lib/consent-records";
import { FakeStoryteller } from "@/lib/ai/fake";
import * as commands from "@/lib/books/commands";
import { loadBook } from "@/lib/books/queries";
import { getFile } from "@/lib/storage";

const owner = `test-${randomUUID()}`;
const stranger = `test-${randomUUID()}`;
const bunny = { name: "Bun", type: "toy", pronouns: "he/him", note: "" };
const setup = { theme: "space", ageRange: "4-6", idea: "", dedication: "For Maya" };
let photo: Buffer;
let bookId: string;
const load = async () => (await loadBook(owner, bookId))!;

beforeAll(async () => {
  photo = await sharp({ create: { width: 40, height: 40, channels: 3, background: "#2b7a4b" } }).jpeg().toBuffer();
  await db.insert(user).values([owner, stranger].map((id) => ({ id, name: "Test", email: `${id}@example.com` })));
  for (const person of [owner, stranger]) await confirmAdult(person, ADULT_CONSENT);
});
beforeEach(async () => {
  vi.restoreAllMocks();
  for (const b of await db.query.books.findMany({ where: eq(books.userId, owner) })) await commands.deleteBook(owner, b.id);
  bookId = await commands.createBook(owner);
});
afterAll(async () => {
  for (const b of await db.query.books.findMany({ where: eq(books.userId, owner) })) await commands.deleteBook(owner, b.id);
  await db.delete(usageEvents).where(eq(usageEvents.userId, owner));
  for (const id of [owner, stranger]) await db.delete(user).where(eq(user.id, id));
});
const withStory = async () => {
  await commands.addCharacter(owner, bookId, bunny, photo, photoConsent("toy"));
  await commands.writeStory(owner, bookId, setup);
};

test("goes from photo to approved story", async () => {
  await withStory();
  let book = await load();
  expect(book.status).toBe("story_ready");
  expect(book.pages.map((p) => p.number)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  expect(book.pages[1].characterIds).toEqual([book.cast[0].id]);

  await commands.requestChange(owner, bookId, "add a moon", 3);
  await commands.editPage(owner, bookId, 5, "Bun built a sandcastle.");
  book = await load();
  expect(book.pages[3].text).toContain("add a moon");
  expect(book.pages[2].text).not.toContain("add a moon");
  expect(book.pages[5].briefStale).toBe(true);

  await commands.approveStory(owner, bookId);
  book = await load();
  expect(book.status).toBe("approved");
  expect(book.pages[5]).toMatchObject({ brief: "Shows: Bun built a sandcastle.", briefStale: false });
  await expect(commands.editPage(owner, bookId, 5, "Too late")).rejects.toThrow("moved on");
});

test("AI rewrites are limited, typing is not", async () => {
  await withStory();
  await commands.requestChange(owner, bookId, "add a moon", 3);
  expect((await load()).rewrites).toBe(2);
  await db.update(books).set({ rewrites: 20 }).where(eq(books.id, bookId));
  await expect(commands.requestChange(owner, bookId, "add a star", 3)).rejects.toThrow("type changes yourself");
  await expect(commands.startOver(owner, bookId)).rejects.toThrow("20 times"); // or there'd be no story left
  await commands.editPage(owner, bookId, 3, "Bun saw a star.");
  expect((await load()).pages[3].text).toBe("Bun saw a star.");
});

test("every photo needs its own agreement, kept word for word", async () => {
  const agreements = () => db.query.consents.findMany({ where: and(eq(consents.userId, owner), eq(consents.kind, "photo")) });
  const before = (await agreements()).length;
  for (const agreed of [null, "on", true, photoConsent("child")]) { // the last is for a different kind of photo
    await expect(commands.addCharacter(owner, bookId, bunny, photo, agreed)).rejects.toThrow("tick the box about this photo");
  }
  await expect(commands.addCharacter(stranger, bookId, bunny, photo, photoConsent("toy"))).rejects.toThrow("couldn't find");
  await expect(commands.deleteBook(stranger, bookId)).rejects.toThrow("couldn't find");
  expect((await load()).cast).toEqual([]);
  expect(await agreements()).toHaveLength(before);

  await commands.addCharacter(owner, bookId, bunny, photo, photoConsent("toy"));
  await expect(commands.addCharacter(owner, bookId, { ...bunny, name: "Nora", type: "child" }, photo, photoConsent("toy"))).rejects.toThrow("tick the box");
  await commands.addCharacter(owner, bookId, { ...bunny, name: "Nora", type: "child" }, photo, photoConsent("child"));
  const made = (await agreements()).filter((c) => c.bookId === bookId);
  expect(made.map((c) => c.wording).sort()).toEqual([photoConsent("child"), photoConsent("toy")].sort());

  // The record outlives the book, without pointing at anything deleted.
  await commands.deleteBook(owner, bookId);
  expect(await db.query.consents.findFirst({ where: eq(consents.id, made[0].id) })).toMatchObject({ bookId: null, characterId: null, wording: made[0].wording });
});

test("books are for adults, including on accounts made before we asked", async () => {
  await db.delete(consents).where(eq(consents.userId, stranger));
  await expect(commands.createBook(stranger)).rejects.toThrow("18 or older");
  const [old] = await db.insert(books).values({ userId: stranger }).returning();
  await expect(commands.addCharacter(stranger, old.id, bunny, photo, photoConsent("toy"))).rejects.toThrow("18 or older");
  await expect(confirmAdult(stranger, "on")).rejects.toThrow("tick the box");
  await confirmAdult(stranger, ADULT_CONSENT);
  await confirmAdult(stranger, ADULT_CONSENT);
  expect(await db.$count(consents, eq(consents.userId, stranger))).toBe(1);
  await commands.addCharacter(stranger, old.id, bunny, photo, photoConsent("toy"));
  await commands.deleteBook(stranger, old.id);
});

test("deleting a book deletes its photos", async () => {
  await commands.addCharacter(owner, bookId, bunny, photo, photoConsent("toy"));
  const key = (await load()).cast[0].photoKey!;
  await getFile(key);
  await commands.deleteBook(owner, bookId);
  await expect(getFile(key)).rejects.toThrow();
});

test("a double click writes only one story", async () => {
  await commands.addCharacter(owner, bookId, bunny, photo, photoConsent("toy"));
  const write = vi.spyOn(FakeStoryteller.prototype, "write");
  const results = await Promise.allSettled([1, 2, 3].map(() => commands.writeStory(owner, bookId, setup)));
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(write).toHaveBeenCalledTimes(1);
});

test("a failed attempt keeps what was typed and can be retried", async () => {
  await commands.addCharacter(owner, bookId, bunny, photo, photoConsent("toy"));
  vi.spyOn(FakeStoryteller.prototype, "write").mockRejectedValueOnce(new Error("outage"));
  await expect(commands.writeStory(owner, bookId, setup)).rejects.toThrow("outage");
  expect(await load()).toMatchObject({ status: "draft", theme: "space", busyUntil: null });
  await commands.writeStory(owner, bookId, setup);
  expect((await load()).status).toBe("story_ready");
});

test("unsuitable text is stopped on the way in and at approval", async () => {
  await commands.addCharacter(owner, bookId, bunny, photo, photoConsent("toy"));
  await expect(commands.writeStory(owner, bookId, { ...setup, idea: "UNSUITABLE" })).rejects.toThrow("children's book");
  await commands.writeStory(owner, bookId, setup);
  await expect(commands.requestChange(owner, bookId, "UNSUITABLE")).rejects.toThrow("children's book");
  await commands.editTitle(owner, bookId, "UNSUITABLE");
  await expect(commands.approveStory(owner, bookId)).rejects.toThrow("your edits");
  expect((await load()).status).toBe("story_ready");
});

test("edits are checked with the whole story, not only on their own", async () => {
  await commands.addCharacter(owner, bookId, bunny, photo, photoConsent("toy"));
  await commands.writeStory(owner, bookId, { ...setup, dedication: "For Ana" });
  // Each half is fine. Together they aren't.
  const isSuitable = vi.spyOn(FakeStoryteller.prototype, "isSuitable").mockImplementation(async (text) => !(text.includes("first half") && text.includes("second half")));
  await commands.editPage(owner, bookId, 2, "The first half.");
  await expect(commands.requestChange(owner, bookId, "second half", 7)).rejects.toThrow("next to the rest");
  expect((await load()).pages[7].text).not.toContain("second half");

  await commands.editPage(owner, bookId, 7, "The second half.");
  await expect(commands.approveStory(owner, bookId)).rejects.toThrow("your edits");
  await commands.editPage(owner, bookId, 7, "A happy ending.");

  // The new picture descriptions are checked as well, before anything is saved.
  const brief = (await load()).pages[2].brief;
  vi.spyOn(FakeStoryteller.prototype, "describePictures").mockResolvedValueOnce(new Map([[2, { brief: "first half, second half", cast: [0] }], [7, { brief: "Fine.", cast: [0] }]]));
  await expect(commands.approveStory(owner, bookId)).rejects.toThrow("your edits");
  expect(await load()).toMatchObject({ status: "story_ready" });
  expect((await load()).pages[2]).toMatchObject({ brief, briefStale: true });

  isSuitable.mockClear();
  await commands.approveStory(owner, bookId);
  const [words, pictures] = isSuitable.mock.calls.map(([text]) => text);
  for (const part of ["For Ana", "The first half.", "Page 1.", "A happy ending."]) expect(words).toContain(part);
  expect(pictures).toContain("Shows: The first half.");
  expect((await load()).status).toBe("approved");
});

test("limits stop extra books and extra spending", async () => {
  await commands.createBook(owner);
  await commands.createBook(owner);
  await expect(commands.createBook(owner)).rejects.toThrow("3 books");
  // A bought book doesn't count.
  const order = { userId: owner, bookId, title: "", address: {} as never, shippingOption: "MAIL", bookCents: 1, shippingCents: 1, totalCents: 2 };
  await db.insert(orders).values({ ...order, status: "shipped" });
  await expect(commands.createBook(owner)).resolves.toBeDefined();
  await db.delete(orders).where(eq(orders.userId, owner));
  await commands.addCharacter(owner, bookId, bunny, photo, photoConsent("toy"));
  await db.insert(usageEvents).values({ userId: owner, kind: "test", model: "test", costMicros: 3_000_000 });
  await expect(commands.writeStory(owner, bookId, setup)).rejects.toThrow("today's limit");
  await db.delete(usageEvents).where(eq(usageEvents.userId, owner));
});
