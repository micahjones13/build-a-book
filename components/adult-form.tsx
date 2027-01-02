"use client";

import { confirmAdult } from "@/app/(app)/create/actions";
import { ADULT_CONSENT } from "@/lib/consent";
import { ConsentBox } from "./consent-box";
import { ErrorText } from "./ui";
import { useAction } from "./use-action";

/** For accounts that were made without this question, such as older ones. */
export function AdultForm() {
  const { busy, error, run } = useAction();
  return (
    <form action={(form) => run(() => confirmAdult(form))} className="toy-box max-w-lg space-y-4 p-6">
      <h2 className="text-2xl font-semibold">One thing before you start</h2>
      <p>Build-a-Book is for parents and other adults making books for children.</p>
      <ConsentBox name="adult" words={ADULT_CONSENT} />
      <ErrorText>{error}</ErrorText>
      <button className="btn" disabled={busy}>{busy ? "Saving…" : "Continue"}</button>
    </form>
  );
}
