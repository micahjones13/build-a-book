"use client";

/* eslint-disable @next/next/no-img-element -- private files, checked per request */
import { chooseVersion, redrawPage } from "@/app/(app)/create/actions";
import { BookView } from "./book-view";
import { RedrawForm, type Redraws } from "./redraw-form";
import { ErrorText } from "./ui";
import { WordsForm } from "./words-form";
import { useAction } from "./use-action";

export type BookPage = {
  number: number;
  text: string;
  drawing: boolean;
  /** Not drawn until the book is ordered. */
  later: boolean;
  error: string | null;
  selected: string | null;
  versions: { id: string; url: string }[];
};

type Props = { bookId: string; title: string; dedication: string | null; redraws: Redraws; pages: BookPage[]; /** Finished, so the words can be fixed. */ canEdit: boolean };

export function FlipBook({ bookId, title, dedication, redraws, pages, canEdit }: Props) {
  const shown = pages.map(({ text, drawing, later, selected, versions }) => {
    const url = versions.find((v) => v.id === selected)?.url;
    const note = drawing ? (url ? "Drawing a new version…" : "Drawing…") : url ? undefined : later ? "We’ll draw this page when you order the book." : "This picture didn’t work out.";
    return { text, url, note };
  });
  return (
    <BookView title={title} dedication={dedication} pages={shown}>
      {(at) => {
        const page = pages[at];
        const name = at === 0 ? "the cover" : `page ${at}`;
        return (
          <>
            <ErrorText>{page.error}</ErrorText>
            {page.versions.length > 1 && <Versions bookId={bookId} page={page} name={name} />}
            {shown[at].url && !page.drawing && <RedrawForm subject={name} redraws={redraws} send={(note) => redrawPage(bookId, page.number, note)} />}
            {canEdit && (at === 0
              ? <><WordsForm bookId={bookId} where="title" label="Change the title" text={title} /><WordsForm bookId={bookId} where="dedication" label="Change the dedication" text={dedication ?? ""} /></>
              : <WordsForm bookId={bookId} where={at} label={`Change the words on page ${at}`} text={page.text} />)}
          </>
        );
      }}
    </BookView>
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
