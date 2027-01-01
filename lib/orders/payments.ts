import "server-only";
import Stripe from "stripe";
import { env } from "@/lib/env";

export type Checkout = {
  /** Our id for what is being bought: an order or some redraws. */
  orderId: string | null;
  amountCents: number | null;
  paid: boolean;
  expired: boolean;
  paymentId: string | null;
};

export interface Payments {
  /** Opens a payment page and returns its address. */
  open(order: { id: string; bookCents: number; shippingCents: number; shippingLabel: string; bookId: string; email: string }): Promise<{ sessionId: string; url: string }>;
  /** The same, for extra redraws. */
  openRedraws(purchase: { id: string; bookId: string; redraws: number; cents: number; email: string }): Promise<{ sessionId: string; url: string }>;
  /** The current state, straight from the payment service. */
  find(sessionId: string): Promise<Checkout>;
  refund(orderId: string, paymentId: string): Promise<void>;
}

const orderUrl = (id: string) => `${env.APP_URL}/orders/${id}`;
const redrawsUrl = ({ id, bookId }: { id: string; bookId: string }) => `${env.APP_URL}/create/${bookId}/redraws/${id}`;

class StripePayments implements Payments {
  private stripe = new Stripe(env.STRIPE_SECRET_KEY!);

  open: Payments["open"] = async (order) => {
    const session = await this.stripe.checkout.sessions.create({
      mode: "payment",
      ui_mode: "hosted_page",
      integration_identifier: "hosted_web_0001",
      client_reference_id: order.id,
      customer_email: order.email,
      // No title or address: Stripe has no need for a child's name.
      line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: order.bookCents, product_data: { name: "Personalized hardcover storybook" } } }],
      shipping_options: [{ shipping_rate_data: { type: "fixed_amount", display_name: order.shippingLabel, fixed_amount: { amount: order.shippingCents, currency: "usd" } } }],
      payment_intent_data: { metadata: { orderId: order.id } },
      custom_text: { submit: { message: "This is a demo shop. No real money moves and no book is shipped." } },
      success_url: orderUrl(order.id),
      cancel_url: `${env.APP_URL}/create/${order.bookId}/order`,
      expires_at: Math.floor(Date.now() / 1000) + 60 * 60, // prices can change
    }, { idempotencyKey: `checkout-${order.id}` });
    return { sessionId: session.id, url: session.url! };
  };

  openRedraws: Payments["openRedraws"] = async (purchase) => {
    const session = await this.stripe.checkout.sessions.create({
      mode: "payment",
      ui_mode: "hosted_page",
      integration_identifier: "hosted_web_0001",
      client_reference_id: purchase.id,
      customer_email: purchase.email,
      line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: purchase.cents, product_data: { name: `${purchase.redraws} picture redraws` } } }],
      payment_intent_data: { metadata: { redrawsId: purchase.id } },
      custom_text: { submit: { message: "This is a demo shop. No real money moves." } },
      success_url: redrawsUrl(purchase),
      cancel_url: `${env.APP_URL}/create/${purchase.bookId}/pictures`,
      expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
    }, { idempotencyKey: `checkout-${purchase.id}` });
    return { sessionId: session.id, url: session.url! };
  };

  find: Payments["find"] = async (sessionId) => {
    const session = await this.stripe.checkout.sessions.retrieve(sessionId);
    const intent = session.payment_intent;
    return {
      orderId: session.client_reference_id,
      amountCents: session.amount_total,
      paid: session.payment_status === "paid",
      expired: session.status === "expired",
      paymentId: typeof intent === "string" ? intent : (intent?.id ?? null),
    };
  };

  refund: Payments["refund"] = async (orderId, paymentId) => {
    await this.stripe.refunds.create({ payment_intent: paymentId }, { idempotencyKey: `refund-${orderId}` });
  };
}

/** Everything the tests need to know is in the made-up session id. */
class FakePayments implements Payments {
  open: Payments["open"] = async ({ id, bookCents, shippingCents }) => ({ sessionId: `fake_${id}_${bookCents + shippingCents}`, url: orderUrl(id) });
  openRedraws: Payments["openRedraws"] = async (purchase) => ({ sessionId: `fake_${purchase.id}_${purchase.cents}`, url: redrawsUrl(purchase) });
  find: Payments["find"] = async (sessionId) => {
    const [, orderId, amount] = sessionId.split("_");
    return { orderId, amountCents: Number(amount), paid: true, expired: false, paymentId: `fake_payment_${orderId}` };
  };
  refund: Payments["refund"] = async () => {};
}

let paymentsInUse: Payments | undefined;
export const payments = (): Payments => (paymentsInUse ??= env.ORDER_MODE === "fake" ? new FakePayments() : new StripePayments());
