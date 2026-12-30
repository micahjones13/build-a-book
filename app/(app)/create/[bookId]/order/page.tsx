import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { OrderForm } from "@/components/order-form";
import { DemoNotice } from "@/components/ui";
import { resumePath } from "@/lib/books/queries";
import { orderingEnabled } from "@/lib/orders/orders";
import { loadOwnBook } from "../load";

export const metadata: Metadata = { title: "Order a printed book" };
// Placing an order makes the print files, which takes a few seconds.
export const maxDuration = 120;

export default function OrderPage({ params }: PageProps<"/create/[bookId]/order">) {
  return <Suspense fallback={<p>Opening the toy box…</p>}><Order params={params} /></Suspense>;
}

async function Order({ params }: Pick<PageProps<"/create/[bookId]/order">, "params">) {
  const book = await loadOwnBook(params);
  if (!orderingEnabled) notFound();
  if (book.status !== "ready") redirect(resumePath(book));
  return (
    <>
      <h1 className="text-4xl font-bold">Order a printed book</h1>
      <p className="mt-2 text-lg">A real 8.5 x 8.5 inch hardcover of <strong>{book.title}</strong>, exactly as it looks now. Redrawing a page later won&rsquo;t change what you ordered.</p>
      <DemoNotice card />
      <OrderForm bookId={book.id} />
    </>
  );
}
