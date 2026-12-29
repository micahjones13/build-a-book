import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { removeCharacter } from "@/app/(app)/create/actions";
import { ActionButton } from "@/components/action-button";
import { CharacterForm } from "@/components/character-form";
import { Steps } from "@/components/ui";
import { CHARACTER_TYPES, MAX_CHARACTERS } from "@/lib/books/options";
import { fileUrl } from "@/lib/books/files";
import { resumePath } from "@/lib/books/queries";
import { loadOwnBook } from "../load";

export const metadata: Metadata = { title: "Choose the cast" };

export default function CastPage({ params }: PageProps<"/create/[bookId]/cast">) {
  return (
    <>
      <Steps current={1} />
      <h1 className="text-4xl font-bold">Who&rsquo;s in the story?</h1>
      <p className="mt-2 text-lg">Add one to four characters. A child and a favorite toy make a great pair.</p>
      <Suspense fallback={<p className="mt-6">Opening the toy box…</p>}><Cast params={params} /></Suspense>
    </>
  );
}

async function Cast({ params }: Pick<PageProps<"/create/[bookId]/cast">, "params">) {
  const book = await loadOwnBook(params);
  if (book.status !== "draft") redirect(resumePath(book));

  return (
    <>
      {book.cast.length > 0 && (
        <ul className="my-8 grid gap-6 sm:grid-cols-2 md:grid-cols-4">
          {book.cast.map((c) => (
            <li key={c.id} className="toy-box overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element -- private file, checked per request */}
              {c.photoKey && <img src={fileUrl(c.photoKey)} alt={`Photo of ${c.name}`} className="aspect-square w-full object-cover" />}
              <div className="p-4">
                <h2 className="text-xl font-semibold">{c.name}</h2>
                <p className="text-muted">{CHARACTER_TYPES[c.type]}, {c.pronouns}</p>
                <ActionButton busyText="Removing…" action={removeCharacter.bind(null, book.id, c.id)}>Remove</ActionButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      {book.cast.length > 0 && <Link href={`/create/${book.id}/setup`} className="btn mb-10">Next: the story idea</Link>}
      <div className="mt-6">
        {book.cast.length < MAX_CHARACTERS
          ? <CharacterForm bookId={book.id} needsConsent={!book.photoConsentAt} />
          : <p className="font-semibold">Your cast is full. Remove someone to add another character.</p>}
      </div>
    </>
  );
}
