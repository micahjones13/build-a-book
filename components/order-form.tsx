"use client";

import { useState, type FormEvent } from "react";
import { getQuotes, placeOrder } from "@/app/(app)/orders/actions";
import { ADDRESS_LIMITS, dollars, SHIPPING_LABELS, STATES, type Quote } from "@/lib/orders/options";
import { ErrorText, fieldClass } from "./ui";
import { useAction } from "./use-action";

const day = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export function OrderForm({ bookId }: { bookId: string }) {
  const { busy, error, run } = useAction();
  const [address, setAddress] = useState<Record<string, string>>({});
  const [quotes, setQuotes] = useState<Quote[]>();
  const [option, setOption] = useState("");
  const chosen = quotes?.find((q) => q.option === option);
  const total = chosen && chosen.bookCents + chosen.shippingCents;

  function findPrices(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const typed = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    run(async () => {
      const result = await getQuotes(bookId, typed);
      if (result.value) { setAddress(typed); setQuotes(result.value); setOption(result.value[0].option); }
      return result;
    });
  }

  return (
    <div className="max-w-2xl">
      {/* Any edit makes the prices out of date. */}
      <form onSubmit={findPrices} onChange={() => setQuotes(undefined)} className="grid gap-4 sm:grid-cols-6">
        <h2 className="text-2xl font-semibold sm:col-span-6">Where should it go?</h2>
        <label className="font-semibold sm:col-span-6">Full name<input name="name" required maxLength={ADDRESS_LIMITS.name} autoComplete="name" className={fieldClass} /></label>
        <label className="font-semibold sm:col-span-4">Street address<input name="street1" required maxLength={ADDRESS_LIMITS.street} autoComplete="address-line1" className={fieldClass} /></label>
        <label className="font-semibold sm:col-span-2">Apartment (optional)<input name="street2" maxLength={ADDRESS_LIMITS.street} autoComplete="address-line2" className={fieldClass} /></label>
        <label className="font-semibold sm:col-span-3">City<input name="city" required maxLength={ADDRESS_LIMITS.city} autoComplete="address-level2" className={fieldClass} /></label>
        <label className="font-semibold sm:col-span-1">State
          <select name="stateCode" required defaultValue="" autoComplete="address-level1" className={fieldClass}>
            <option value="" disabled />
            {STATES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="font-semibold sm:col-span-2">ZIP code<input name="postcode" required inputMode="numeric" maxLength={10} autoComplete="postal-code" className={fieldClass} /></label>
        <label className="font-semibold sm:col-span-3">Phone, for the delivery company<input name="phone" type="tel" required maxLength={ADDRESS_LIMITS.phone} autoComplete="tel" className={fieldClass} /></label>
        <p className="text-muted sm:col-span-6">We ship within the United States. Your address goes to our printer, Lulu.</p>
        {!quotes && <button className="btn sm:col-span-3" disabled={busy}>{busy ? "Asking the printer…" : "See prices"}</button>}
      </form>

      {quotes && (
        <section className="mt-10">
          <fieldset>
            <legend className="font-display text-2xl font-semibold">How fast?</legend>
            <p className="mt-1">These dates are for a book you approve today. Printing starts when you approve it.</p>
            <div className="mt-3 grid gap-3">
              {quotes.map((q) => (
                <label key={q.option} className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border-3 border-ink bg-paper px-5 py-3 has-checked:bg-yellow has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue">
                  <input type="radio" name="option" value={q.option} checked={option === q.option} onChange={() => setOption(q.option)} className="sr-only" />
                  <span><span className="block font-display text-lg font-semibold">{SHIPPING_LABELS[q.option] ?? q.option}</span>Arrives about {day(q.from)} to {day(q.to)}</span>
                  <span className="font-semibold">{dollars(q.shippingCents)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {chosen && total && (
            <>
              <dl className="mt-6 grid grid-cols-[1fr_auto] gap-y-1 text-lg">
                <dt>Hardcover book, 24 pages</dt><dd className="text-right">{dollars(chosen.bookCents)}</dd>
                <dt>Shipping</dt><dd className="text-right">{dollars(chosen.shippingCents)}</dd>
                <dt className="font-semibold">Total, tax included</dt><dd className="text-right font-semibold">{dollars(total)}</dd>
              </dl>
              <button type="button" className="btn mt-6" disabled={busy} onClick={() => run(() => placeOrder(bookId, address, option, total))}>
                {busy ? "Getting your book ready…" : `Continue to payment, ${dollars(total)}`}
              </button>
            </>
          )}
        </section>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
