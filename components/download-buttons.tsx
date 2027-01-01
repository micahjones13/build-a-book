"use client";

import Link from "next/link";
import { downloadPdf } from "@/app/(app)/create/actions";
import type { PrintFile } from "@/lib/print/documents";
import { ErrorText, linkButton } from "./ui";
import { useAction } from "./use-action";

function Download({ bookId, file, children }: { bookId: string; file: PrintFile; children: string }) {
  const { busy, error, run } = useAction();
  return (
    <div>
      <button type="button" disabled={busy} className={file === "book" ? "btn" : linkButton}
        onClick={() => run(async () => {
          const result = await downloadPdf(bookId, file);
          if (result.url) window.location.assign(result.url);
          return result;
        })}>
        {busy ? "Putting the pages together…" : children}
      </button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function DownloadButtons({ bookId, canOrder, canDownload }: { bookId: string; canOrder: boolean; canDownload: boolean }) {
  return (
    <section className="mx-auto mt-12 max-w-lg text-center">
      <h2 className="text-2xl font-semibold">Take it home</h2>
      {canOrder && (
        <>
          <p className="mt-2 mb-4">Get a real hardcover, printed and shipped to you.</p>
          <Link href={`/create/${bookId}/order`} className="btn">Order a printed book</Link>
        </>
      )}
      {!canDownload && <p className="mt-6">You can download it too, once you&rsquo;ve ordered and approved it.</p>}
      {canDownload && <><p className="mt-6 mb-4">{canOrder ? "Or download" : "Download"} your book to read on a screen or print yourself.</p>
      <Download bookId={bookId} file="book">Download my book (PDF)</Download>
      <details className="mt-4">
        <summary className="min-h-11 cursor-pointer content-center font-semibold text-blue">Files for a print shop</summary>
        <p>An 8.5 x 8.5 inch hardcover comes as two files: the inside pages and the wraparound cover.</p>
        <div className="mt-2 flex flex-wrap justify-center gap-6">
          <Download bookId={bookId} file="interior">Inside pages</Download>
          <Download bookId={bookId} file="cover">Cover</Download>
        </div>
      </details></>}
    </section>
  );
}
