import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { StoryEditor } from "@/components/story-editor";
import { Steps } from "@/components/ui";
import { resumePath } from "@/lib/books/queries";
import { loadOwnBook } from "../load";

export const metadata: Metadata = { title: "Read and edit" };
export const maxDuration = 300; // rewriting runs inside this page's server actions

export default function StoryPage({ params }: PageProps<"/create/[bookId]/story">) {
  return (
    <>
      <Steps current={3} />
      <Suspense fallback={<p>Opening the toy box…</p>}><Story params={params} /></Suspense>
    </>
  );
}

async function Story({ params }: Pick<PageProps<"/create/[bookId]/story">, "params">) {
  const book = await loadOwnBook(params);
  if (book.status !== "story_ready") redirect(resumePath(book));
  const pages = book.pages.filter((p) => p.number > 0).map(({ number, text }) => ({ number, text }));
  return (
    <>
      <h1 className="text-4xl font-bold">Read your story</h1>
      <p className="mt-2 mb-8 text-lg">Change the words yourself, or ask for a rewrite. AI can get things wrong, so read every page. The words are final once the pictures are drawn.</p>
      <StoryEditor bookId={book.id} title={book.title ?? ""} pages={pages} />
    </>
  );
}
