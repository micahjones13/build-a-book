import "server-only";
import type { ShippingAddress } from "@/db/schema";
import { env } from "@/lib/env";
import { BOOK_FORMAT } from "@/lib/print/format";
import { LULU_SANDBOX, LuluClient, type PrintJob } from "@/lib/print/lulu";
import type { Quote } from "./options";

export type PrintStatus = { state: "submitted" | "in_production" | "shipped" | "canceled"; trackingUrl?: string };
type Job = { orderId: string; address: ShippingAddress; option: string; interiorUrl: string; coverUrl: string };

export interface Printer {
  /** What the printer charges us, by shipping option, cheapest first. */
  quotes(address: ShippingAddress): Promise<Quote[]>;
  /** The job already made for an order, if any. */
  find(orderId: string): Promise<string | undefined>;
  submit(job: Job): Promise<string>;
  status(jobId: string): Promise<PrintStatus>;
}

const cents = (amount: string) => Math.round(Number(amount) * 100);
const { podPackageId, pageCount } = BOOK_FORMAT;
const toLulu = (a: ShippingAddress) => ({
  name: a.name, street1: a.street1, ...(a.street2 && { street2: a.street2 }), city: a.city,
  state_code: a.stateCode, postcode: a.postcode, country_code: "US", phone_number: a.phone,
});

/** Lulu's own steps, reduced to the ones a buyer cares about. */
export function toStatus(job: Pick<PrintJob, "status" | "line_items">): PrintStatus {
  switch (job.status.name) {
    case "SHIPPED": return { state: "shipped", trackingUrl: job.line_items.flatMap((i) => i.tracking_urls ?? []).find((url) => /^https?:\/\//.test(url)) };
    case "IN_PRODUCTION": return { state: "in_production" };
    case "REJECTED": case "CANCELED": case "ERROR": return { state: "canceled" };
    default: return { state: "submitted" };
  }
}

class LuluPrinter implements Printer {
  private lulu = new LuluClient({ baseUrl: LULU_SANDBOX, clientKey: env.LULU_CLIENT_KEY!, clientSecret: env.LULU_CLIENT_SECRET! });

  async quotes(to: ShippingAddress) {
    const address = toLulu(to);
    const options = await this.lulu.shippingOptions({ podPackageId, pageCount, address });
    const quotes = await Promise.all(options.map(async (o) => {
      const cost = await this.lulu.quote({ podPackageId, pageCount, address, shippingOption: o.level });
      const shippingCents = cents(cost.shipping_cost.total_cost_incl_tax);
      return { option: o.level, shippingCents, bookCents: cents(cost.total_cost_incl_tax) - shippingCents, from: o.min_delivery_date, to: o.max_delivery_date };
    }));
    return quotes.sort((a, b) => a.shippingCents - b.shippingCents);
  }

  async find(orderId: string) {
    const job = await this.lulu.findPrintJob(orderId);
    return job && String(job.id);
  }

  async submit(job: Job) {
    const contactEmail = /<(.+)>/.exec(env.EMAIL_FROM)?.[1] ?? env.EMAIL_FROM; // ours, not the buyer's
    const created = await this.lulu.createPrintJob({
      externalId: job.orderId, podPackageId, title: "Personalized storybook", contactEmail,
      interiorUrl: job.interiorUrl, coverUrl: job.coverUrl, shippingOption: job.option, address: toLulu(job.address),
    });
    return String(created.id);
  }

  async status(jobId: string) {
    return toStatus(await this.lulu.printJob(jobId));
  }
}

/** Prints nothing. Jobs move along by themselves, one step per `stepMs`. */
export class PretendPrinter implements Printer {
  constructor(private stepMs: number) {}

  async quotes(): Promise<Quote[]> {
    return [
      { option: "MAIL", bookCents: 1791, shippingCents: 604, from: "2030-01-13", to: "2030-01-18" },
      { option: "EXPRESS", bookCents: 1791, shippingCents: 3788, from: "2030-01-05", to: "2030-01-08" },
    ];
  }

  async find(): Promise<string | undefined> { return undefined; }
  async submit({ orderId }: Job) { return `pretend-${Date.now()}-${orderId}`; }

  async status(jobId: string): Promise<PrintStatus> {
    const steps = (Date.now() - Number(jobId.split("-")[1])) / this.stepMs;
    return { state: steps < 1 ? "submitted" : steps < 2 ? "in_production" : "shipped" };
  }
}

let printerInUse: Printer | undefined;
export function printer(): Printer {
  if (printerInUse) return printerInUse;
  if (env.ORDER_MODE === "sandbox") return (printerInUse = new LuluPrinter());
  const pretend = new PretendPrinter(env.ORDER_MODE === "fake" ? 1000 : 60_000);
  if (env.ORDER_MODE === "rehearsal") {
    const lulu = new LuluPrinter();
    pretend.quotes = (address?: ShippingAddress) => lulu.quotes(address!);
  }
  return (printerInUse = pretend);
}
