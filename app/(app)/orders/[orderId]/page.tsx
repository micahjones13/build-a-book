import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionButton } from "@/components/action-button";
import { RefundChoice } from "@/components/refund-choice";
import { RefreshWhile } from "@/components/refresh-while";
import { DemoNotice } from "@/components/ui";
import { findBook } from "@/lib/books/queries";
import { dollars, SHIPPING_LABELS } from "@/lib/orders/options";
import { findOrder, hasUsedRefund } from "@/lib/orders/orders";
import { requireUser } from "@/lib/session";
import { refreshOrder } from "../actions";
import { ORDER_STATUS, STEPS } from "../status";

export const metadata: Metadata = { title: "Your order" };

export default function OrderPage({ params }: PageProps<"/orders/[orderId]">) {
  return <Suspense fallback={<p>Looking for your parcel…</p>}><Details params={params} /></Suspense>;
}

async function Details({ params }: Pick<PageProps<"/orders/[orderId]">, "params">) {
  const [{ orderId }, user] = await Promise.all([params, requireUser()]);
  const order = await findOrder(user.id, orderId);
  if (!order) notFound();
  const book = order.status === "paid" && !order.approvedAt && order.bookId ? await findBook(user.id, order.bookId) : undefined;
  const { label, detail } = !book ? ORDER_STATUS[order.status] : book.status === "ready"
    ? { label: "Ready to check", detail: "Your book is finished. Check every page, then approve it for printing." }
    : { label: "Finishing your book", detail: "Thank you! We’re drawing the rest of the pages, which takes a few minutes. You’ll check them before anything is printed." };
  const text = order.buyerRefundAt ? "We’ve sent your money back. It can take 5 to 10 days to show up." : detail;
  const step = (STEPS as readonly string[]).indexOf(order.status);
  const { name, street1, street2, city, stateCode, postcode } = order.address;

  return (
    <div className="max-w-2xl">
      <RefreshWhile active={order.status === "awaiting_payment" || (order.status === "paid" && book?.status !== "ready")} />
      <p><Link href="/orders" className="font-semibold text-blue underline">My orders</Link></p>
      <h1 className="mt-2 text-4xl font-bold">{order.title}</h1>
      <DemoNotice />
      <section className="toy-box p-6">
        <div role="status">
          <h2 className="text-2xl font-semibold">{label}</h2>
          <p className="mt-1">{text}</p>
        </div>
        {book && <p className="mt-4"><Link href={`/create/${book.id}/pictures`} className="btn">{book.status === "ready" ? "Check my book" : "See my book"}</Link></p>}
        {book && <RefundChoice orderId={order.id} used={await hasUsedRefund(user.id)} />}
        {order.trackingUrl && <p className="mt-2"><a href={order.trackingUrl} className="font-semibold text-blue underline">Track your parcel</a></p>}
        {step >= 0 && (
          <ol className="mt-5 grid grid-cols-4 gap-2" aria-label="Progress">
            {STEPS.map((s, i) => (
              <li key={s} aria-current={i === step ? "step" : undefined} className={`text-sm ${i <= step ? "font-semibold" : "text-muted"}`}>
                <span className={`mb-1 block h-3 rounded-full border-2 border-ink ${i <= step ? "bg-green" : "bg-paper"}`} />{ORDER_STATUS[s].label}
              </li>
            ))}
          </ol>
        )}
        {["awaiting_payment", "submitted", "in_production"].includes(order.status) && (
          <div className="mt-4"><ActionButton busyText="Checking…" action={refreshOrder.bind(null, order.id)}>Check for news</ActionButton></div>
        )}
        {(order.status === "canceled" || order.status === "awaiting_payment") && order.bookId && (
          <p className="mt-2"><Link href={`/create/${order.bookId}/order`} className="font-semibold text-blue underline">Start the order again</Link></p>
        )}
      </section>
      <section className="mt-8 grid gap-8 sm:grid-cols-2">
        <div>
          <h2 className="text-xl font-semibold">Going to</h2>
          <address className="mt-1 not-italic">{name}<br />{street1}{street2 && <><br />{street2}</>}<br />{city}, {stateCode} {postcode}</address>
        </div>
        <dl className="grid h-fit grid-cols-[1fr_auto] gap-y-1">
          <dt>Hardcover book</dt><dd className="text-right">{dollars(order.bookCents)}</dd>
          <dt>{SHIPPING_LABELS[order.shippingOption] ?? "Shipping"}</dt><dd className="text-right">{dollars(order.shippingCents)}</dd>
          <dt className="font-semibold">Total</dt><dd className="text-right font-semibold">{dollars(order.totalCents)}</dd>
        </dl>
      </section>
    </div>
  );
}
