import { redirect } from "next/navigation";
import { confirmRedraws } from "@/lib/orders/redraws";
import { report } from "@/lib/report";
import { requireUser } from "@/lib/session";

/** Where the payment page sends someone who has just bought redraws. */
export async function GET(_: Request, { params }: RouteContext<"/create/[bookId]/redraws/[purchaseId]">) {
  const [{ bookId, purchaseId }, user] = await Promise.all([params, requireUser()]);
  try {
    await confirmRedraws(user.id, purchaseId);
  } catch (error) {
    // The payment message will settle it, so just take them back to their book.
    await report("Redraws couldn't be confirmed", error, purchaseId);
  }
  redirect(`/create/${bookId}/pictures`);
}
