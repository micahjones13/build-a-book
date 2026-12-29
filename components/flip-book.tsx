"use client";

/* eslint-disable @next/next/no-img-element -- private files, checked per request */
import { useState, type KeyboardEvent } from "react";
import { chooseVersion, redrawPage } from "@/app/(app)/create/actions";
import { RedrawForm } from "./redraw-form";
import { ErrorText } from "./ui";
import { useAction } from "./use-action";

export type BookPage = {
  number: number;
  text: string;
  drawing: boolean;
  error: string | null;
  selected: string | null;
  versions: { id: string; url: string }[];
};

type Props = { bookId: string; title: string; dedication: string | null; redrawsLeft: number; pages: BookPage[] };

export function FlipBook({ bookId, title, dedication, redrawsLeft, pages }: Props) {
  const [at, setAt] = useState(0);
  const page = pages[at];
  const picture = page.versions.find((v) => v.id === page.selected);
  const name = at === 0 ? "the cover" : `page ${at}`;
  const turn = (by: number) => setAt((now) => Math.min(pages.length - 1, Math.max(0, now + by)));

  function onKeyDown(event: KeyboardEvent) {
    if (event.target instanceof HTMLInputElement) return; // arrows move the cursor there
    if (event.key === "ArrowRight") turn(1);
    if (event.key === "ArrowLeft") turn(-1);
  }

  return (
    <section aria-label="Book preview" onKeyDown={onKeyDown}>
      <div className={`toy-box mx-auto grid overflow-hidden ${at === 0 ? "max-w-lg" : "md:grid-cols-2"}`}>
        <div className={`flex flex-col justify-center p-8 text-center ${at === 0 ? "" : "md:aspect-square"}`} aria-live="polite">
          {at === 0
            ? <><h2 className="text-3xl font-bold text-balance">{title}</h2>{dedication && <p className="mt-2 italic">{dedication}</p>}</>
            : <p className="text-xl leading-relaxed whitespace-pre-line text-pretty">{page.text}</p>}
        </div>
        <div className="relative grid aspect-square place-items-center bg-cream">
          {picture && <img src={picture.url} alt={`Illustration for ${name}`} className="size-full object-cover" />}
          {page.drawing && <p className={picture ? "absolute bottom-3 rounded-xl bg-paper px-4 py-2 font-semibold" : "font-semibold"}>{picture ? "Drawing a new version…" : "Drawing…"}</p>}
          {!picture && !page.drawing && <p className="p-6 text-center font-semibold">This picture didn&rsquo;t work out.</p>}
        </div>
      </div>
      <div className="mt-5 flex items-center justify-center gap-6">
        <button type="button" className="btn" onClick={() => turn(-1)} disabled={at === 0} aria-label="Previous page">Back</button>
        <span className="min-w-28 text-center font-semibold">{at === 0 ? "Cover" : `Page ${at} of ${pages.length - 1}`}</span>
        <button type="button" className="btn" onClick={() => turn(1)} disabled={at === pages.length - 1} aria-label="Next page">Next</button>
      </div>
      {/* A new key clears any half-typed note when the page turns. */}
      <div key={at} className="mx-auto mt-6 max-w-lg">
        <ErrorText>{page.error}</ErrorText>
        {page.versions.length > 1 && <Versions bookId={bookId} page={page} name={name} />}
        {picture && !page.drawing && <RedrawForm subject={name} left={redrawsLeft} send={(note) => redrawPage(bookId, page.number, note)} />}
      </div>
    </section>
  );
}

function Versions({ bookId, page, name }: { bookId: string; page: BookPage; name: string }) {
  const { busy, error, run } = useAction();
  return (
    <div>
      <h3 className="font-semibold">Choose a version</h3>
      <div className="mt-2 flex flex-wrap gap-3">
        {page.versions.map((version, i) => (
          <button key={version.id} type="button" disabled={busy} aria-pressed={version.id === page.selected}
            className="size-20 cursor-pointer overflow-hidden rounded-xl border-3 border-ink aria-pressed:border-red aria-pressed:outline-3 aria-pressed:outline-yellow"
            onClick={() => run(() => chooseVersion(bookId, page.number, version.id))}>
            <img src={version.url} alt={`Version ${i + 1} of ${name}`} className="size-full object-cover" />
          </button>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
