import Stripe from "stripe";
import { env } from "@/lib/env";
import { checkPayment } from "@/lib/orders/orders";

/** Stripe calls this when a payment changes. An error response makes it try again later. */
export async function POST(request: Request) {
  if (!env.STRIPE_WEBHOOK_SECRET) return new Response("Not set up", { status: 404 });
  let event: Stripe.Event;
  try {
    event = await Stripe.webhooks.constructEventAsync(await request.text(), request.headers.get("stripe-signature") ?? "", env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return new Response("Bad signature", { status: 400 });
  }
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.expired":
      await checkPayment(event.data.object.id);
      break;
    case "checkout.session.async_payment_failed":
      await checkPayment(event.data.object.id, true);
  }
  return new Response("OK");
}
