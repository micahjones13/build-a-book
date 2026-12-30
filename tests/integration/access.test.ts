import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { db } from "@/db";
import { books, user } from "@/db/schema";
import { findBook, listBooks } from "@/lib/books/queries";
import { deleteFiles, getFile, putFile, signedUrl } from "@/lib/storage";

const owner = `test-${randomUUID()}`;
const stranger = `test-${randomUUID()}`;
let bookId: string;

beforeAll(async () => {
  await db.insert(user).values([owner, stranger].map((id) => ({ id, name: "Test", email: `${id}@example.com` })));
  [{ id: bookId }] = await db.insert(books).values({ userId: owner, title: "Mine" }).returning({ id: books.id });
});
afterAll(async () => {
  for (const id of [owner, stranger]) await db.delete(user).where(eq(user.id, id));
});

test("a book is visible to its owner only", async () => {
  expect((await findBook(owner, bookId))?.title).toBe("Mine");
  expect(await findBook(stranger, bookId)).toBeUndefined();
  expect(await listBooks(stranger)).toEqual([]);
});

test("files load through a signed link and never without one", async () => {
  const key = `test/${randomUUID()}.txt`;
  await putFile(key, Buffer.from("hello"), "text/plain");
  try {
    const url = await signedUrl(key);
    expect(await (await fetch(url)).text()).toBe("hello");
    expect((await fetch(url.split("?")[0])).status).toBe(403);
  } finally {
    await deleteFiles([key]);
  }
  await expect(getFile(key)).rejects.toThrow();
});
