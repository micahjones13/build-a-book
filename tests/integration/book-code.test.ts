import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, expect, test } from "vitest";
import { db } from "@/db";
import { user } from "@/db/schema";
import { ADULT_CONSENT } from "@/lib/consent";
import { confirmAdult } from "@/lib/consent-records";
import { canMakeBooks, redeemCode } from "@/lib/access";
import { createBook, deleteBook } from "@/lib/books/commands";
import { env } from "@/lib/env";

let id: string;
beforeEach(async () => {
  env.BOOK_CODE = "Paper-Moon-42";
  id = `test-${randomUUID()}`;
  await db.insert(user).values({ id, name: "Sam", email: `${id}@example.com` });
  await confirmAdult(id, ADULT_CONSENT);
});
afterEach(async () => {
  env.BOOK_CODE = undefined;
  await db.delete(user).where(eq(user.id, id));
});

test("making a book needs the code, once", async () => {
  await expect(createBook(id)).rejects.toThrow("needs a code");
  await expect(redeemCode(id, "paper-moon-41")).rejects.toThrow("didn't work");
  expect(await canMakeBooks(id)).toBe(false);
  await redeemCode(id, " paper-moon-42 ");
  await deleteBook(id, await createBook(id));
});

test("guessing stops after ten tries, even all at once", async () => {
  const results = await Promise.allSettled(Array.from({ length: 15 }, () => redeemCode(id, "wrong")));
  expect(results.filter((r) => r.status === "rejected" && /too many/.test(r.reason.message))).toHaveLength(5);
  await expect(redeemCode(id, "Paper-Moon-42")).rejects.toThrow("too many");
});

test("without a code set, anyone can make a book", async () => {
  env.BOOK_CODE = undefined;
  expect(await canMakeBooks(id)).toBe(true);
});
