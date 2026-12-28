import type { Metadata } from "next";
import { Suspense } from "react";
import { SignOutButton } from "@/components/sign-out-button";
import { listBooks } from "@/lib/books/queries";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "My books" };

export default function LibraryPage() {
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-4xl font-bold">My books</h1>
        <SignOutButton />
      </div>
      <Suspense fallback={<p className="mt-6">Opening the toy box…</p>}>
        <Shelf />
      </Suspense>
    </>
  );
}

async function Shelf() {
  const user = await requireUser();
  const books = await listBooks(user.id);
  if (books.length === 0) {
    return <p className="toy-box mt-6 p-8 text-lg">Hi {user.name}! Your shelf is empty. Book creation is coming next.</p>;
  }
  return (
    <ul className="mt-6 grid gap-6 sm:grid-cols-2 md:grid-cols-3">
      {books.map((book) => <li key={book.id} className="toy-box p-6 font-display text-xl">{book.title ?? "Untitled book"}</li>)}
    </ul>
  );
}
