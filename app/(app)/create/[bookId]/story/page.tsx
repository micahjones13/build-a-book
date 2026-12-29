import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { reopenStory } from "@/app/(app)/create/actions";
import { ActionButton } from "@/components/action-button";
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
  if (book.status === "draft") redirect(resumePath(book));
  const pages = book.pages.filter((p) => p.number > 0);

  if (book.status === "story_ready") {
    return (
      <>
        <h1 className="text-4xl font-bold">Read your story</h1>
        <p className="mt-2 mb-8 text-lg">Change the words yourself, or ask for a rewrite. AI can get things wrong, so read every page.</p>
        <StoryEditor bookId={book.id} title={book.title ?? ""} pages={pages.map(({ number, text }) => ({ number, text }))} />
      </>
    );
  }
  return (
    <article className="mx-auto max-w-2xl">
      <h1 className="text-4xl font-bold">{book.title}</h1>
      {book.dedication && <p className="mt-3 text-lg italic">{book.dedication}</p>}
      <div className="toy-box my-8 p-6">
        <p className="text-lg font-semibold">Your story is approved. Drawing the pictures is coming next.</p>
        <ActionButton busyText="Opening…" action={reopenStory.bind(null, book.id)}>Keep editing the words</ActionButton>
      </div>
      <ol className="space-y-6 text-xl">
        {pages.map((p) => <li key={p.id} className="whitespace-pre-line"><span className="block text-base font-semibold text-muted">Page {p.number}</span>{p.text}</li>)}
      </ol>
    </article>
  );
}
