import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { books, characters, pages } from "@/db/schema";
import { signedUrl } from "@/lib/storage";

// Every query here takes the owner's id, so one user can never load another's book.

export function listBooks(userId: string) {
  return db.query.books.findMany({ where: eq(books.userId, userId), orderBy: desc(books.createdAt) });
}

export async function findBook(userId: string, bookId: string) {
  if (!z.uuid().safeParse(bookId).success) return undefined; // Postgres would throw
  return db.query.books.findFirst({ where: and(eq(books.id, bookId), eq(books.userId, userId)) });
}

/** A book with its cast and pages. Page 0 is the cover. */
export async function loadBook(userId: string, bookId: string) {
  const book = await findBook(userId, bookId);
  if (!book) return undefined;
  const [cast, allPages] = await Promise.all([
    db.query.characters.findMany({ where: eq(characters.bookId, book.id), orderBy: [asc(characters.createdAt), asc(characters.id)] }),
    db.query.pages.findMany({ where: eq(pages.bookId, book.id), orderBy: asc(pages.number) }),
  ]);
  return { ...book, cast, pages: allPages };
}

export type FullBook = NonNullable<Awaited<ReturnType<typeof loadBook>>>;

export function photoUrls(cast: FullBook["cast"]) {
  return Promise.all(cast.map((c) => (c.photoKey ? signedUrl(c.photoKey) : null)));
}

/** Where to pick this book up again. */
export function resumePath(book: { id: string; status: string }) {
  return `/create/${book.id}/${book.status === "draft" ? "cast" : "story"}`;
}
