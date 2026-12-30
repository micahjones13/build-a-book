import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { retryPages } from "@/app/(app)/create/actions";
import { ActionButton } from "@/components/action-button";
import { DownloadButtons } from "@/components/download-buttons";
import { FlipBook } from "@/components/flip-book";
import { RefreshWhile } from "@/components/refresh-while";
import { Steps } from "@/components/ui";
import { isDrawing } from "@/lib/books/draw-state";
import { fileUrl, webVersion } from "@/lib/books/files";
import { loadVersions, resumePath } from "@/lib/books/queries";
import { env } from "@/lib/env";
import { orderingEnabled } from "@/lib/orders/orders";
import { loadOwnBook } from "../load";

export const metadata: Metadata = { title: "Your book" };
// Making the print files takes a few seconds, more on a small server.
export const maxDuration = 120;

export default function PicturesPage({ params }: PageProps<"/create/[bookId]/pictures">) {
  return (
    <>
      <Steps current={5} />
      <Suspense fallback={<p>Opening the toy box…</p>}><Pictures params={params} /></Suspense>
    </>
  );
}

async function Pictures({ params }: Pick<PageProps<"/create/[bookId]/pictures">, "params">) {
  const book = await loadOwnBook(params);
  if (["draft", "story_ready", "approved"].includes(book.status)) redirect(resumePath(book));
  const versions = await loadVersions(book);
  const pages = book.pages.map((p) => ({
    number: p.number,
    text: p.text,
    drawing: isDrawing(p),
    error: isDrawing(p) ? null : p.drawError,
    selected: p.selectedIllustrationId,
    versions: (versions.get(p.id) ?? []).map((v) => ({ id: v.id, url: fileUrl(webVersion(v.imageKey)) })),
  }));
  const finished = pages.filter((p) => p.selected).length;
  const stopped = pages.filter((p) => !p.selected && !p.drawing).length;

  return (
    <>
      <RefreshWhile active={pages.some((p) => p.drawing)} />
      <h1 className="text-4xl font-bold">{book.status === "ready" ? "Your book is ready" : "Drawing your book"}</h1>
      {book.status === "ready"
        ? <p className="mt-2 mb-8 text-lg">Turn the pages and check every picture. AI sometimes gets details wrong, and you can redraw any page.</p>
        : (
          <div className="mt-2 mb-8 text-lg">
            <p role="status">{finished} of {pages.length} pictures done.{pages.some((p) => p.drawing) && " This takes a few minutes. You can leave and come back."}</p>
            <progress className="mt-3 h-4 w-full max-w-md accent-green" max={pages.length} value={finished} aria-label="Pictures finished" />
            {stopped > 0 && (
              <div className="mt-4">
                <p className="mb-3">{stopped === 1 ? "One picture" : `${stopped} pictures`} didn&rsquo;t work out. The finished ones are safe.</p>
                <ActionButton primary busyText="Trying again…" action={retryPages.bind(null, book.id)}>Try the missing pictures again</ActionButton>
              </div>
            )}
          </div>
        )}
      <FlipBook bookId={book.id} title={book.title ?? ""} dedication={book.dedication} pages={pages} redrawsLeft={env.MAX_REDRAWS_PER_BOOK - book.redraws} />
      {book.status === "ready" && <DownloadButtons bookId={book.id} canOrder={orderingEnabled} />}
    </>
  );
}
