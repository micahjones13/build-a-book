"use client";

import { useState } from "react";
import { editFinished } from "@/app/(app)/create/actions";
import { LIMITS } from "@/lib/books/options";
import { ErrorText, fieldClass, outlineButton } from "./ui";
import { useAction } from "./use-action";

type Props = { bookId: string; where: "title" | "dedication" | number; label: string; text: string };

/** Changes one piece of a finished book's words. */
export function WordsForm({ bookId, where, label, text }: Props) {
  const { busy, error, run } = useAction();
  const [value, setValue] = useState(text);
  const field = { value, className: fieldClass, onChange: (e: { target: { value: string } }) => setValue(e.target.value) };
  return (
    <form className="mt-5" onSubmit={(e) => { e.preventDefault(); run(() => editFinished(bookId, where, value)); }}>
      <label className="block font-semibold">{label}
        {typeof where === "number"
          ? <textarea {...field} required rows={4} maxLength={LIMITS.pageText} />
          : <input {...field} required={where === "title"} maxLength={LIMITS[where]} />}
      </label>
      {value.trim() !== text && <button className={`${outlineButton} mt-3`} disabled={busy}>{busy ? "Checking…" : "Save the words"}</button>}
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
