import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdultForm } from "@/components/adult-form";
import { ActionButton } from "@/components/action-button";
import { SignOutButton } from "@/components/sign-out-button";
import { CodeForm } from "@/components/code-form";
import { canMakeBooks } from "@/lib/access";
import { isAdult } from "@/lib/consent-records";
import { listBooks, resumePath } from "@/lib/books/queries";
import { requireUser } from "@/lib/session";
import { createBook, deleteBook } from "../create/actions";

export const metadata: Metadata = { title: "My books" };

export default function LibraryPage() {
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-4xl font-bold">My books</h1>
        <div className="flex items-center gap-5">
          <Link href="/orders" className="font-semibold text-blue underline">Orders</Link>
          <Link href="/account" className="font-semibold text-blue underline">Account</Link>
          <SignOutButton />
        </div>
      </div>
      <Suspense fallback={<p className="mt-6">Opening the toy box…</p>}>
        <Shelf />
      </Suspense>
    </>
  );
}

async function Shelf() {
  const user = await requireUser();
  const [books, allowed, adult] = await Promise.all([listBooks(user.id), canMakeBooks(user.id), isAdult(user.id)]);
  return (
    <div className="mt-6">
      {books.length === 0 && <p className="mb-6 text-lg">Hi {user.name}! Your shelf is empty. Let&rsquo;s fill it.</p>}
      {!allowed ? <CodeForm /> : !adult ? <AdultForm />
        : <ActionButton primary busyText="Opening a new book…" action={createBook}>Start a new book</ActionButton>}
      <ul className="mt-10 grid gap-6 sm:grid-cols-2 md:grid-cols-3">
        {books.map((book) => (
          <li key={book.id} className="toy-box p-6">
            <h2 className="text-xl font-semibold">
              <Link href={resumePath(book)} className="underline underline-offset-4">{book.title ?? "Untitled book"}</Link>
            </h2>
            <p className="mt-1 text-muted">{STATUS[book.status]}</p>
            <ActionButton busyText="Deleting…" confirm="Delete this book and its photos? This can't be undone." action={deleteBook.bind(null, book.id)}>Delete</ActionButton>
          </li>
        ))}
      </ul>
    </div>
  );
}

const STATUS = {
  draft: "Choosing the cast and theme",
  story_ready: "Story ready to read",
  approved: "Meeting the characters",
  illustrating: "Drawing the pictures",
  preview: "First look ready",
  ready: "Finished",
  failed: "Needs another try",
};
