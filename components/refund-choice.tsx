import { refundOrder } from "@/app/(app)/orders/actions";
import { HELP_EMAIL } from "@/lib/orders/options";
import { ActionButton } from "./action-button";

/** Offered until the buyer approves their book. */
export function RefundChoice({ orderId, used }: { orderId: string; used: boolean }) {
  return (
    <div className="mt-6">
      <p>Not what you hoped for? You can get all your money back until you approve the book.</p>
      {used
        ? <p>Email <a href={`mailto:${HELP_EMAIL}`} className="font-semibold text-blue underline">{HELP_EMAIL}</a> and we&rsquo;ll refund you.</p>
        : <ActionButton busyText="Sending your money back…" confirm="Cancel this order and get a full refund?" action={refundOrder.bind(null, orderId)}>Get a full refund</ActionButton>}
    </div>
  );
}
