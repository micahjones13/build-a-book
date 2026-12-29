import { notFound } from "next/navigation";
import { loadBook } from "@/lib/books/queries";
import { requireUser } from "@/lib/session";

export async function loadOwnBook(params: Promise<{ bookId: string }>) {
  const [{ bookId }, user] = await Promise.all([params, requireUser()]);
  const book = await loadBook(user.id, bookId);
  if (!book) notFound();
  return book;
}
