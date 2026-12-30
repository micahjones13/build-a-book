import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { parseFileKey } from "@/lib/books/files";

test("only recognizes our own picture files", () => {
  const [book, file] = [randomUUID(), randomUUID()];
  expect(parseFileKey(`books/${book}/drawings/${file}.webp`)).toEqual({ bookId: book, contentType: "image/webp" });
  expect(parseFileKey(`books/${book}/photos/${file}.jpg`)?.contentType).toBe("image/jpeg");
  for (const bad of [`books/${book}/../${randomUUID()}/photos/${file}.jpg`, `books/${book}/photos/${file}.svg`, `books/${book}/print/${file}.png`, `x/books/${book}/photos/${file}.jpg`, ""]) {
    expect(parseFileKey(bad)).toBeUndefined();
  }
});
