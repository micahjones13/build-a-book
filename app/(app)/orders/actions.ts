"use server";

import { redirect } from "next/navigation";
import { UserError } from "@/lib/errors";
import type { Quote } from "@/lib/orders/options";
import * as orders from "@/lib/orders/orders";
import * as redraws from "@/lib/orders/redraws";
import { report } from "@/lib/report";
import { requireUser } from "@/lib/session";

type Result = { error?: string };

async function run<T>(work: () => Promise<T>): Promise<Result & { value?: T }> {
  try {
    return { value: await work() };
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    await report("Something a visitor did failed", error);
    return { error: "Something went wrong on our side. Please try again." };
  }
}

export async function getQuotes(bookId: string, address: Record<string, string>): Promise<Result & { value?: Quote[] }> {
  const user = await requireUser();
  return run(() => orders.getQuotes(user.id, bookId, address));
}

/** Sends the buyer to the payment page. */
export async function placeOrder(bookId: string, address: Record<string, string>, option: string, shownCents: number): Promise<Result> {
  const user = await requireUser();
  const { error, value } = await run(() => orders.placeOrder(user, bookId, address, option, shownCents));
  if (value) redirect(value);
  return { error };
}

/** The payment page for more redraws. The browser opens it, as coming back needs a full page load. */
export async function buyRedraws(bookId: string): Promise<Result & { value?: string }> {
  const user = await requireUser();
  return run(() => redraws.buyRedraws(user, bookId));
}

/** Sends a finished, paid book to print. */
export async function approveOrder(orderId: string): Promise<Result> {
  const user = await requireUser();
  const { error } = await run(() => orders.approveOrder(user.id, orderId));
  if (error) return { error };
  redirect(`/orders/${orderId}`);
}

export async function refundOrder(orderId: string): Promise<Result> {
  const user = await requireUser();
  const { error } = await run(() => orders.refundBuyer(user.id, orderId));
  if (error) return { error };
  redirect(`/orders/${orderId}`);
}

export async function refreshOrder(orderId: string): Promise<Result> {
  const user = await requireUser();
  const { error } = await run(() => orders.refreshOrder(user.id, orderId));
  if (error) return { error };
  redirect(`/orders/${orderId}`); // shows the new state
}
