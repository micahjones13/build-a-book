import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { books } from "@/db/schema";

// Every query here takes the owner's id, so one user can never load another's book.

export function listBooks(userId: string) {
  return db.query.books.findMany({ where: eq(books.userId, userId), orderBy: desc(books.createdAt) });
}

export function findBook(userId: string, bookId: string) {
  return db.query.books.findFirst({ where: and(eq(books.id, bookId), eq(books.userId, userId)) });
}
