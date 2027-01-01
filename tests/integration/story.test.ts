import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { db } from "@/db";
import { books, orders, usageEvents, user } from "@/db/schema";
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
  await commands.addCharacter(owner, bookId, bunny, photo, true);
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

test("photos need consent, and only the owner can change a book", async () => {
  await expect(commands.addCharacter(owner, bookId, bunny, photo, false)).rejects.toThrow("permission");
  await expect(commands.addCharacter(stranger, bookId, bunny, photo, true)).rejects.toThrow("couldn't find");
  await expect(commands.deleteBook(stranger, bookId)).rejects.toThrow("couldn't find");
  expect((await load()).cast).toEqual([]);
});

test("deleting a book deletes its photos", async () => {
  await commands.addCharacter(owner, bookId, bunny, photo, true);
  const key = (await load()).cast[0].photoKey!;
  await getFile(key);
  await commands.deleteBook(owner, bookId);
  await expect(getFile(key)).rejects.toThrow();
});

test("a double click writes only one story", async () => {
  await commands.addCharacter(owner, bookId, bunny, photo, true);
  const write = vi.spyOn(FakeStoryteller.prototype, "write");
  const results = await Promise.allSettled([1, 2, 3].map(() => commands.writeStory(owner, bookId, setup)));
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(write).toHaveBeenCalledTimes(1);
});

test("a failed attempt keeps what was typed and can be retried", async () => {
  await commands.addCharacter(owner, bookId, bunny, photo, true);
  vi.spyOn(FakeStoryteller.prototype, "write").mockRejectedValueOnce(new Error("outage"));
  await expect(commands.writeStory(owner, bookId, setup)).rejects.toThrow("outage");
  expect(await load()).toMatchObject({ status: "draft", theme: "space", busyUntil: null });
  await commands.writeStory(owner, bookId, setup);
  expect((await load()).status).toBe("story_ready");
});

test("unsuitable text is stopped on the way in and at approval", async () => {
  await commands.addCharacter(owner, bookId, bunny, photo, true);
  await expect(commands.writeStory(owner, bookId, { ...setup, idea: "UNSUITABLE" })).rejects.toThrow("children's book");
  await commands.writeStory(owner, bookId, setup);
  await expect(commands.requestChange(owner, bookId, "UNSUITABLE")).rejects.toThrow("children's book");
  await commands.editTitle(owner, bookId, "UNSUITABLE");
  await expect(commands.approveStory(owner, bookId)).rejects.toThrow("your edits");
  expect((await load()).status).toBe("story_ready");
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
  await commands.addCharacter(owner, bookId, bunny, photo, true);
  await db.insert(usageEvents).values({ userId: owner, kind: "test", model: "test", costMicros: 3_000_000 });
  await expect(commands.writeStory(owner, bookId, setup)).rejects.toThrow("today's limit");
  await db.delete(usageEvents).where(eq(usageEvents.userId, owner));
});
