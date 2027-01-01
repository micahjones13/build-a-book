export const SHIPPING_LABELS: Record<string, string> = {
  MAIL: "Standard mail",
  PRIORITY_MAIL: "Priority mail",
  GROUND_HD: "Ground, home delivery",
  GROUND_BUS: "Ground, business",
  GROUND: "Ground",
  EXPEDITED: "Two-day",
  EXPRESS: "Overnight",
};

/** For anything the site can't sort out by itself. */
export const HELP_EMAIL = "hello@build-a-book.store";

export const STATES = ("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT " +
  "NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY").split(" ");

/** The printer's limits. */
export const ADDRESS_LIMITS = { name: 35, street: 30, city: 30, phone: 20 } as const;

export type Quote = {
  option: string;
  bookCents: number;
  shippingCents: number;
  /** Estimated arrival, as YYYY-MM-DD. */
  from: string;
  to: string;
};

export const dollars = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
