"use client";

import { useState } from "react";
import { approveStory, editPage, editTitle, requestChange, startOver } from "@/app/(app)/create/actions";
import { LIMITS } from "@/lib/books/options";
import { ActionButton } from "./action-button";
import { ErrorText, fieldClass, linkButton } from "./ui";
import { useAction } from "./use-action";

type Page = { number: number; text: string };

export function StoryEditor({ bookId, title, pages }: { bookId: string; title: string; pages: Page[] }) {
  // Approving with unsaved typing would silently lose it.
  const [unsaved, setUnsaved] = useState<ReadonlySet<number>>(new Set());
  const mark = (number: number, dirty: boolean) => setUnsaved((before) => {
    const after = new Set(before);
    if (dirty) after.add(number); else after.delete(number);
    return after;
  });

  return (
    <>
      <div className="toy-box p-6">
        <EditableText key={title} label="Title" value={title} max={LIMITS.title} rows={1}
          onDirty={(d) => mark(0, d)} save={(text) => editTitle(bookId, text)} />
      </div>
      <ol className="mt-6 grid gap-6 md:grid-cols-2">
        {pages.map(({ number, text }) => (
          <li key={number} className="toy-box p-6">
            {/* A new key resets the box when the saved words change. */}
            <EditableText key={text} label={`Page ${number}`} value={text} max={LIMITS.pageText} rows={5}
              onDirty={(d) => mark(number, d)} save={(value) => editPage(bookId, number, value)} />
            <ChangeRequest label={`Ask for a change to page ${number}`} disabled={unsaved.has(number)}
              send={(wanted) => requestChange(bookId, wanted, number)} />
          </li>
        ))}
      </ol>
      <div className="toy-box mt-6 p-6">
        <h2 className="text-2xl font-semibold">Change the whole story</h2>
        <ChangeRequest label="What should be different?" disabled={unsaved.size > 0} send={(wanted) => requestChange(bookId, wanted)} open />
      </div>
      <div className="mt-10">
        {unsaved.size > 0
          ? <p role="status" className="font-semibold">Save or undo your edits before you approve the story.</p>
          : <ActionButton primary busyText="Checking your story…" action={() => approveStory(bookId)}>I love it, use this story</ActionButton>}
        <div className="mt-6">
          <ActionButton busyText="Starting over…" confirm="Discard this story and go back to the cast?" action={() => startOver(bookId)}>
            Start over with a new story
          </ActionButton>
        </div>
      </div>
    </>
  );
}

type EditableProps = {
  label: string;
  value: string;
  max: number;
  rows: number;
  onDirty: (dirty: boolean) => void;
  save: (text: string) => ReturnType<typeof editPage>;
};

function EditableText({ label, value, max, rows, onDirty, save }: EditableProps) {
  const [text, setText] = useState(value);
  const { busy, error, run } = useAction();
  const dirty = text !== value;
  const update = (next: string) => { setText(next); onDirty(next !== value); };

  return (
    <div>
      <label className="block font-display text-lg font-semibold">{label}
        <textarea rows={rows} maxLength={max} value={text} readOnly={busy} onChange={(e) => update(e.target.value)} className={`${fieldClass} font-sans text-lg`} />
      </label>
      {dirty && (
        <div className="mt-2 flex gap-5">
          <button type="button" className={linkButton} disabled={busy}
            onClick={() => run(() => save(text), () => { setText(text.trim()); onDirty(false); })}>{busy ? "Saving…" : "Save"}</button>
          <button type="button" className={linkButton} disabled={busy} onClick={() => update(value)}>Undo</button>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

type ChangeProps = { label: string; disabled: boolean; send: (wanted: string) => ReturnType<typeof requestChange>; open?: boolean };

function ChangeRequest({ label, disabled, send, open = false }: ChangeProps) {
  const { busy, error, run } = useAction();
  const [wanted, setWanted] = useState("");
  return (
    <details className="mt-3" open={open || undefined}>
      <summary className="min-h-11 cursor-pointer content-center font-semibold text-blue">{open ? "Describe your change" : "Ask for a change"}</summary>
      <form className="mt-2" onSubmit={(e) => { e.preventDefault(); run(() => send(wanted), () => setWanted("")); }}>
        <label className="block font-semibold">{label}
          <input required maxLength={LIMITS.request} value={wanted} onChange={(e) => setWanted(e.target.value)} placeholder="Make it funnier" className={fieldClass} />
        </label>
        <button className={`${linkButton} mt-2`} disabled={busy || disabled}>{busy ? "Rewriting… this can take a minute" : "Rewrite it"}</button>
        {disabled && <p className="text-muted">Save or undo your edits first.</p>}
        <ErrorText>{error}</ErrorText>
      </form>
    </details>
  );
}
