"use client";

import { useState } from "react";
import type { Result } from "@/app/(app)/create/actions";
import { LIMITS } from "@/lib/books/options";
import { ErrorText, fieldClass, outlineButton } from "./ui";
import { useAction } from "./use-action";

export function RedrawForm({ send, left, subject }: { send: (note: string) => Promise<Result>; left: number; subject: string }) {
  const { busy, error, run } = useAction();
  const [note, setNote] = useState("");
  if (left <= 0) return <p className="mt-3 text-muted">You&rsquo;ve used all the redraws for this book.</p>;
  return (
    <form className="mt-5" onSubmit={(e) => { e.preventDefault(); run(() => send(note), () => setNote("")); }}>
      <h3 className="text-lg font-semibold">Not quite right? Draw it again</h3>
      <label className="mt-1 block font-semibold">What should change about {subject}?
        <input value={note} maxLength={LIMITS.request} onChange={(e) => setNote(e.target.value)} placeholder="Leave empty for a completely new try" className={fieldClass} />
      </label>
      <button className={`${outlineButton} mt-3`} disabled={busy}>{busy ? "Sending…" : `Redraw (${left} left)`}</button>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
