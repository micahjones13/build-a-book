import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SetupForm } from "@/components/setup-form";
import { Steps } from "@/components/ui";
import { resumePath } from "@/lib/books/queries";
import { loadOwnBook } from "../load";

export const metadata: Metadata = { title: "Story idea" };
export const maxDuration = 300; // writing runs inside this page's server action

export default function SetupPage({ params }: PageProps<"/create/[bookId]/setup">) {
  return (
    <>
      <Steps current={2} />
      <h1 className="text-4xl font-bold">What&rsquo;s the story about?</h1>
      <p className="mt-2 mb-8 text-lg">AI writes the words first. You can read and change them before any pictures are drawn.</p>
      <Suspense fallback={<p>Opening the toy box…</p>}><Setup params={params} /></Suspense>
    </>
  );
}

async function Setup({ params }: Pick<PageProps<"/create/[bookId]/setup">, "params">) {
  const book = await loadOwnBook(params);
  if (book.status !== "draft" || book.cast.length === 0) redirect(resumePath(book));
  const { theme, ageRange, idea, dedication } = book;
  return (
    <>
      <p className="mb-8">Starring <strong>{book.cast.map((c) => c.name).join(", ")}</strong>. <Link className="text-blue underline" href={`/create/${book.id}/cast`}>Change the cast</Link></p>
      <SetupForm bookId={book.id} saved={{ theme, ageRange, idea, dedication }} />
    </>
  );
}
