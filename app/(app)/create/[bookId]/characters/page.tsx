import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { approveSheet, drawBook, drawCharacters, redrawSheet, reopenStory } from "@/app/(app)/create/actions";
import { ActionButton } from "@/components/action-button";
import { RedrawForm } from "@/components/redraw-form";
import { RefreshWhile } from "@/components/refresh-while";
import { ErrorText, Steps } from "@/components/ui";
import { isDrawing } from "@/lib/books/draw-state";
import { fileUrl, webVersion } from "@/lib/books/files";
import { redrawsLeft } from "@/lib/books/redraws";
import { resumePath } from "@/lib/books/queries";
import { orderingEnabled } from "@/lib/orders/orders";
import { loadOwnBook } from "../load";

export const metadata: Metadata = { title: "Meet the characters" };

export default function CharactersPage({ params }: PageProps<"/create/[bookId]/characters">) {
  return (
    <>
      <Steps current={4} />
      <h1 className="text-4xl font-bold">Meet the characters</h1>
      <p className="mt-2 mb-8 max-w-2xl text-lg">First, AI turns each photo into a storybook character. Every picture in the book is drawn from these, so make sure you like them.</p>
      <Suspense fallback={<p>Opening the toy box…</p>}><Characters params={params} /></Suspense>
    </>
  );
}

async function Characters({ params }: Pick<PageProps<"/create/[bookId]/characters">, "params">) {
  const book = await loadOwnBook(params);
  if (book.status !== "approved") redirect(resumePath(book));
  const cast = book.cast.map((c) => ({ ...c, drawing: isDrawing(c) }));
  const redraws = { bookId: book.id, left: redrawsLeft(book), forSale: orderingEnabled };
  const waiting = cast.filter((c) => !c.sheetKey && !c.drawing);
  const allApproved = cast.every((c) => c.sheetApproved && !c.drawing);

  return (
    <>
      <RefreshWhile active={cast.some((c) => c.drawing)} />
      <ul className="grid gap-6 md:grid-cols-2">
        {cast.map((c) => {
          const picture = c.sheetKey ? webVersion(c.sheetKey) : c.photoKey;
          return (
            <li key={c.id} className="toy-box overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element -- private file, checked per request */}
              {picture && <img src={fileUrl(picture)} alt={c.sheetKey ? `${c.name} as a storybook character` : `Photo of ${c.name}`} className={`aspect-square w-full object-cover ${c.sheetKey ? "" : "opacity-60"}`} />}
              <div className="p-5">
                <h2 className="text-2xl font-semibold">{c.name}</h2>
                {c.drawing && <p role="status" className="mt-2 font-semibold">Drawing… this takes about half a minute.</p>}
                {!c.drawing && <ErrorText>{c.drawError}</ErrorText>}
                {c.sheetKey && !c.drawing && (
                  <>
                    <div className="mt-2">
                      {c.sheetApproved
                        ? <p className="font-semibold text-green">Approved</p>
                        : <ActionButton primary busyText="Saving…" action={approveSheet.bind(null, book.id, c.id)}>{`That's ${c.name}!`}</ActionButton>}
                    </div>
                    {c.photoKey && <RedrawForm subject={c.name} redraws={redraws} send={redrawSheet.bind(null, book.id, c.id)} />}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-8 space-y-4">
        {waiting.length > 0 && <ActionButton primary busyText="Getting the paints out…" action={drawCharacters.bind(null, book.id)}>{waiting.some((c) => c.drawError) ? "Try drawing again" : "Draw my characters"}</ActionButton>}
        {allApproved && <ActionButton primary busyText="Getting the paints out…" action={drawBook.bind(null, book.id)}>{orderingEnabled ? "Draw the cover and first two pages" : "Draw the whole book"}</ActionButton>}
        {allApproved && <p className="text-muted">{orderingEnabled && "This first look is free. "}We draw from your words, so make sure you like them. You can still fix small things once the whole book is drawn.</p>}
        <ActionButton busyText="Opening…" action={reopenStory.bind(null, book.id)}>Go back and edit the words</ActionButton>
      </div>
    </>
  );
}
