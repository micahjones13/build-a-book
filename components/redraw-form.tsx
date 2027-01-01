"use client";

import { useState } from "react";
import type { Result } from "@/app/(app)/create/actions";
import { buyRedraws } from "@/app/(app)/orders/actions";
import { EXTRA_REDRAWS, LIMITS } from "@/lib/books/options";
import { dollars } from "@/lib/orders/options";
import { ActionButton } from "./action-button";
import { ErrorText, fieldClass, outlineButton } from "./ui";
import { useAction } from "./use-action";

/** What is left for this book, and whether more can be bought. */
export type Redraws = { bookId: string; left: number; forSale: boolean };

export function RedrawForm({ send, redraws, subject }: { send: (note: string) => Promise<Result>; redraws: Redraws; subject: string }) {
  const { busy, error, run } = useAction();
  const [note, setNote] = useState("");
  const { bookId, left, forSale } = redraws;
  async function goToPayment() {
    const result = await buyRedraws(bookId);
    if (result.value) window.location.assign(result.value);
    return result;
  }
  if (left <= 0) {
    return (
      <div className="mt-5">
        <p>You&rsquo;ve used all the redraws for this book.</p>
        {forSale && (
          <>
            <ActionButton outline busyText="Opening the payment page…" action={goToPayment}>{`Buy ${EXTRA_REDRAWS.count} redraws for ${dollars(EXTRA_REDRAWS.cents).replace(".00", "")}`}</ActionButton>
            <p className="mt-2 text-muted">This is a demo, so nothing is charged. Pay with the test card 4242 4242 4242 4242.</p>
          </>
        )}
      </div>
    );
  }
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
