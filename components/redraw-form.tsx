"use client";

import { useState } from "react";
import type { Result } from "@/app/(app)/create/actions";
import { LIMITS } from "@/lib/books/options";
import { ErrorText, fieldClass, linkButton } from "./ui";
import { useAction } from "./use-action";

export function RedrawForm({ send, left, subject }: { send: (note: string) => Promise<Result>; left: number; subject: string }) {
  const { busy, error, run } = useAction();
  const [note, setNote] = useState("");
  if (left <= 0) return <p className="mt-3 text-muted">You&rsquo;ve used all the redraws for this book.</p>;
  return (
    <details className="mt-3">
      <summary className="min-h-11 cursor-pointer content-center font-semibold text-blue">Draw it again</summary>
      <form onSubmit={(e) => { e.preventDefault(); run(() => send(note), () => setNote("")); }}>
        <label className="block font-semibold">What should change about {subject}?
          <input value={note} maxLength={LIMITS.request} onChange={(e) => setNote(e.target.value)} placeholder="Leave empty for a completely new try" className={fieldClass} />
        </label>
        <button className={`${linkButton} mt-2`} disabled={busy}>{busy ? "Sending…" : `Redraw (${left} left)`}</button>
        <ErrorText>{error}</ErrorText>
      </form>
    </details>
  );
}
