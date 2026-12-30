import type { Order } from "@/lib/orders/orders";

export const ORDER_STATUS: Record<Order["status"], { label: string; detail: string }> = {
  awaiting_payment: { label: "Waiting for payment", detail: "We haven't seen your payment yet. If you just paid, this page updates by itself in a moment." },
  paid: { label: "Paid", detail: "Thank you! We're sending your book to the printer." },
  submitted: { label: "At the printer", detail: "The printer has your book and is checking the files." },
  in_production: { label: "Being printed", detail: "Your book is being printed and bound." },
  shipped: { label: "Shipped", detail: "Your book is on its way." },
  canceled: { label: "Not paid", detail: "This order was never paid for, so it was canceled." },
  refunded: { label: "Refunded", detail: "This book couldn't be printed, so we refunded you in full." },
};

export const STEPS = ["paid", "submitted", "in_production", "shipped"] as const;
