"use client";

/* eslint-disable @next/next/no-img-element -- pictures may be private and checked per request */
import { useState, type KeyboardEvent, type ReactNode } from "react";

type Page = { text: string; url?: string; note?: string };
type Props = { title: string; dedication: string | null; pages: readonly Page[]; children?: (at: number) => ReactNode };

/** A book to page through. The first page is the cover; `children` adds controls for the open page. */
export function BookView({ title, dedication, pages, children }: Props) {
  const [at, setAt] = useState(0);
  const { text, url, note } = pages[at];
  const next = pages[at + 1]?.url;
  const turn = (by: number) => setAt((now) => Math.min(pages.length - 1, Math.max(0, now + by)));

  function onKeyDown(event: KeyboardEvent) {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return; // arrows move the cursor there
    if (event.key === "ArrowRight") turn(1);
    if (event.key === "ArrowLeft") turn(-1);
  }

  return (
    <section aria-label="Book preview" onKeyDown={onKeyDown}>
      <div className={`toy-box mx-auto grid overflow-hidden ${at === 0 ? "max-w-lg" : "md:grid-cols-2"}`}>
        <div className={`flex flex-col justify-center p-8 text-center ${at === 0 ? "" : "md:aspect-square"}`} aria-live="polite">
          {at === 0
            ? <><h2 className="text-3xl font-bold text-balance">{title}</h2>{dedication && <p className="mt-2 italic">{dedication}</p>}</>
            : <p className="text-xl leading-relaxed whitespace-pre-line text-pretty">{text}</p>}
        </div>
        <div className="relative grid aspect-square place-items-center bg-cream">
          {url && <img src={url} alt={`Illustration for ${at === 0 ? "the cover" : `page ${at}`}`} className="size-full object-cover" />}
          {note && <p className={url ? "absolute bottom-3 rounded-xl bg-paper px-4 py-2 font-semibold" : "p-6 text-center font-semibold"}>{note}</p>}
        </div>
      </div>
      {next && <link rel="prefetch" as="image" href={next} />}
      <div className="mt-5 flex items-center justify-center gap-6">
        <button type="button" className="btn" onClick={() => turn(-1)} disabled={at === 0} aria-label="Previous page">Back</button>
        <span className="min-w-28 text-center font-semibold">{at === 0 ? "Cover" : `Page ${at} of ${pages.length - 1}`}</span>
        <button type="button" className="btn" onClick={() => turn(1)} disabled={at === pages.length - 1} aria-label="Next page">Next</button>
      </div>
      {/* A new key clears any half-typed note when the page turns. */}
      {children && <div key={at} className="mx-auto mt-6 max-w-lg">{children(at)}</div>}
    </section>
  );
}
