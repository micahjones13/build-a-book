import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { dollars } from "@/lib/orders/options";
import { listOrders } from "@/lib/orders/orders";
import { requireUser } from "@/lib/session";
import { ORDER_STATUS } from "./status";

export const metadata: Metadata = { title: "My orders" };

export default function OrdersPage() {
  return <><h1 className="text-4xl font-bold">My orders</h1><Suspense fallback={<p className="mt-6">Looking for parcels…</p>}><Orders /></Suspense></>;
}

async function Orders() {
  const orders = await listOrders((await requireUser()).id);
  if (orders.length === 0) return <p className="mt-6 text-lg">No orders yet. When you like the first look at a book, you can order it from there.</p>;
  return (
    <ul className="mt-6 grid gap-4">
      {orders.map((order) => (
        <li key={order.id} className="toy-box flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="text-xl font-semibold"><Link href={`/orders/${order.id}`} className="underline underline-offset-4">{order.title}</Link></h2>
            <p className="text-muted">{order.createdAt.toLocaleDateString("en-US", { dateStyle: "medium" })}, {dollars(order.totalCents)}</p>
          </div>
          <p className="font-semibold">{ORDER_STATUS[order.status].label}</p>
        </li>
      ))}
    </ul>
  );
}
