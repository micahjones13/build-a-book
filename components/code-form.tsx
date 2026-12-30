"use client";

import Link from "next/link";
import { enterBookCode } from "@/app/(app)/create/actions";
import { ErrorText, fieldClass } from "./ui";
import { useAction } from "./use-action";

export function CodeForm() {
  const { busy, error, run } = useAction();
  return (
    <form action={(form) => run(() => enterBookCode(form))} className="toy-box max-w-lg p-6">
      <h2 className="text-2xl font-semibold">Have a book code?</h2>
      <p className="mt-2">Every book costs real money to write and draw, so for now making one needs a code. Without one, you can still <Link href="/sample" className="font-semibold text-blue underline">read the sample book</Link>.</p>
      <label className="mt-4 block font-semibold">Book code<input name="code" required maxLength={60} autoComplete="off" className={fieldClass} /></label>
      <ErrorText>{error}</ErrorText>
      <button className="btn mt-4" disabled={busy}>{busy ? "Checking…" : "Unlock"}</button>
    </form>
  );
}
