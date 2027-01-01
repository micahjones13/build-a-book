import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { retryPages } from "@/app/(app)/create/actions";
import { approveOrder } from "@/app/(app)/orders/actions";
import { ActionButton } from "@/components/action-button";
import { DownloadButtons } from "@/components/download-buttons";
import { FlipBook } from "@/components/flip-book";
import { RefundChoice } from "@/components/refund-choice";
import { RefreshWhile } from "@/components/refresh-while";
import { Steps } from "@/components/ui";
import { isDrawing } from "@/lib/books/draw-state";
import { fileUrl, webVersion } from "@/lib/books/files";
import { BOUGHT_REDRAWS, FREE_PICTURES } from "@/lib/books/options";
import { canDownload } from "@/lib/books/print";
import { redrawsLeft } from "@/lib/books/redraws";
import { loadVersions, resumePath } from "@/lib/books/queries";
import { findOrderToApprove, hasUsedRefund, orderingEnabled } from "@/lib/orders/orders";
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
  const [versions, toApprove, refundUsed] = await Promise.all([loadVersions(book), findOrderToApprove(book.userId, book.id), hasUsedRefund(book.userId)]);
  const pages = book.pages.map((p) => ({
    number: p.number,
    text: p.text,
    drawing: isDrawing(p),
    later: !book.wholeBook && !p.selectedIllustrationId && p.number >= FREE_PICTURES,
    error: isDrawing(p) ? null : p.drawError,
    selected: p.selectedIllustrationId,
    versions: (versions.get(p.id) ?? []).map((v) => ({ id: v.id, url: fileUrl(webVersion(v.imageKey)) })),
  }));
  const wanted = pages.filter((p) => !p.later);
  const finished = wanted.filter((p) => p.selected).length;
  const stopped = wanted.filter((p) => !p.selected && !p.drawing).length;
  const later = pages.length - wanted.length;

  return (
    <>
      <RefreshWhile active={pages.some((p) => p.drawing)} />
      <h1 className="text-4xl font-bold">{HEADINGS[book.status as keyof typeof HEADINGS] ?? "Drawing your book"}</h1>
      {book.status === "preview" && <p className="mt-2 mb-8 text-lg">This is the cover and the first two pages. If something isn&rsquo;t right, you can redraw it.</p>}
      {book.status === "ready" && <p className="mt-2 mb-8 text-lg">Turn the pages and check every picture. AI sometimes gets details wrong. You can redraw any page and change any of the words.</p>}
      {book.status === "illustrating" && (
          <div className="mt-2 mb-8 text-lg">
            <p role="status">{finished} of {wanted.length} pictures done.{pages.some((p) => p.drawing) && " This takes a few minutes. You can leave and come back."}</p>
            <progress className="mt-3 h-4 w-full max-w-md accent-green" max={wanted.length} value={finished} aria-label="Pictures finished" />
            {stopped > 0 && (
              <div className="mt-4">
                <p className="mb-3">{stopped === 1 ? "One picture" : `${stopped} pictures`} didn&rsquo;t work out. The finished ones are safe.</p>
                <ActionButton primary busyText="Trying again…" action={retryPages.bind(null, book.id)}>Try the missing pictures again</ActionButton>
              </div>
            )}
          </div>
      )}
      <FlipBook bookId={book.id} title={book.title ?? ""} dedication={book.dedication} pages={pages} redraws={{ bookId: book.id, left: redrawsLeft(book), forSale: orderingEnabled }} canEdit={book.status === "ready"} />
      {book.status === "preview" && orderingEnabled && (
        <section className="mx-auto mt-12 max-w-lg text-center">
          <h2 className="text-2xl font-semibold">Want the whole book?</h2>
          <p className="mt-2 mb-4">Order the printed hardcover and we&rsquo;ll draw the other {later} pages. You&rsquo;ll get {BOUGHT_REDRAWS} more redraws to get them just right. Nothing is printed until you&rsquo;ve checked every page.</p>
          <Link href={`/create/${book.id}/order`} className="btn">Order my book</Link>
        </section>
      )}
      {book.status === "ready" && toApprove && (
        <section className="mx-auto mt-12 max-w-lg text-center">
          <h2 className="text-2xl font-semibold">Ready to print?</h2>
          <p className="mt-2 mb-4">You&rsquo;ve paid for this book. Check every page first, because it can&rsquo;t be changed once it goes to the printer.</p>
          <ActionButton primary busyText="Getting your book ready…" confirm="Have you checked every page? The printed book can't be changed after this." action={approveOrder.bind(null, toApprove.id)}>Print my book</ActionButton>
          <RefundChoice orderId={toApprove.id} used={refundUsed} />
        </section>
      )}
      {book.status === "ready" && !toApprove && <DownloadButtons bookId={book.id} canOrder={orderingEnabled} canDownload={canDownload(book)} />}
    </>
  );
}

const HEADINGS = { preview: "Here’s your first look", ready: "Your book is ready" };
