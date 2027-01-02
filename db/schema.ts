import { sql } from "drizzle-orm";
import {
  bigint, boolean, index, integer, jsonb, pgEnum, pgTable, text, timestamp,
  unique, uniqueIndex, uuid, type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { FREE_REDRAWS } from "../lib/books/options";

const createdAt = timestamp({ withTimezone: true }).notNull().defaultNow();
const updatedAt = timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date());

/* ---- Better Auth. Property names must match the library's field names. ---- */

export const user = pgTable("user", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  // Ours, not Better Auth's: who may make books, and wrong codes tried.
  canMakeBooks: boolean().notNull().default(false),
  codeTries: integer().notNull().default(0),
  createdAt,
  updatedAt,
});

export const session = pgTable("session", {
  id: text().primaryKey(),
  userId: text().notNull().references(() => user.id, { onDelete: "cascade" }),
  token: text().notNull().unique(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  ipAddress: text(),
  userAgent: text(),
  createdAt,
  updatedAt,
}, (t) => [index().on(t.userId)]);

export const account = pgTable("account", {
  id: text().primaryKey(),
  accountId: text().notNull(),
  providerId: text().notNull(),
  userId: text().notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  accessTokenExpiresAt: timestamp({ withTimezone: true }),
  refreshTokenExpiresAt: timestamp({ withTimezone: true }),
  scope: text(),
  password: text(),
  createdAt,
  updatedAt,
}, (t) => [index().on(t.userId), unique().on(t.providerId, t.accountId)]);

export const verification = pgTable("verification", {
  id: text().primaryKey(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  createdAt,
  updatedAt,
}, (t) => [index().on(t.identifier)]);

// Kept in Postgres because serverless instances do not share memory.
export const rateLimit = pgTable("rate_limit", {
  id: text().primaryKey(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: bigint({ mode: "number" }).notNull(),
});

/* ---- Books ---- */

export const bookStatus = pgEnum("book_status", [
  "draft", "story_ready", "approved", "illustrating", "preview", "ready", "failed",
]);
export const characterType = pgEnum("character_type", ["child", "toy", "pet", "other"]);
// "drawing" covers waiting in the queue too.
export const drawState = pgEnum("draw_state", ["idle", "drawing", "failed"]);
export const orderStatus = pgEnum("order_status", [
  "awaiting_payment", "paid", "submitted", "in_production", "shipped", "canceled", "refunded",
]);

// What is being drawn for a character sheet or a page right now. A result is
// only saved if its job id still matches, so late or repeated jobs do nothing.
const drawing = {
  drawState: drawState().notNull().default("idle"),
  drawJobId: uuid(),
  drawStartedAt: timestamp({ withTimezone: true }),
  drawError: text(),
};

export const books = pgTable("books", {
  id: uuid().primaryKey().defaultRandom(),
  userId: text().notNull().references(() => user.id, { onDelete: "cascade" }),
  title: text(),
  theme: text(),
  ageRange: text(),
  idea: text(),
  dedication: text(),
  status: bookStatus().notNull().default("draft"),
  // Only on older books. Agreements are now kept one by one, in consents.
  photoConsentAt: timestamp({ withTimezone: true }),
  // Draw every page, not just the free first look. Set once the book is paid for.
  wholeBook: boolean().notNull().default(false),
  // The PDF opens once a buyer approves the book, after which there is no refund.
  canDownload: boolean().notNull().default(false),
  // Repeat drawings used so far, and how many this book may have in all.
  redraws: integer().notNull().default(0),
  redrawsAllowed: integer().notNull().default(FREE_REDRAWS),
  // Times AI has rewritten the words, by page or as a whole.
  rewrites: integer().notNull().default(0),
  // Set while a change is in progress, so two changes cannot overlap. A lapsed
  // time means the earlier attempt crashed and the book is free again.
  busyUntil: timestamp({ withTimezone: true }),
  createdAt,
  updatedAt,
}, (t) => [index().on(t.userId, t.createdAt)]);

export const characters = pgTable("characters", {
  id: uuid().primaryKey().defaultRandom(),
  bookId: uuid().notNull().references(() => books.id, { onDelete: "cascade" }),
  name: text().notNull(),
  type: characterType().notNull(),
  pronouns: text().notNull(),
  note: text(),
  // Null once the original photo has been deleted.
  photoKey: text(),
  photoUploadedAt: timestamp({ withTimezone: true }),
  sheetKey: text(),
  sheetApproved: boolean().notNull().default(false),
  ...drawing,
  createdAt,
}, (t) => [
  index().on(t.bookId),
  index().on(t.photoUploadedAt).where(sql`${t.photoKey} is not null`),
]);

// What someone agreed to, word for word, and when. Kept after a book or photo
// is gone, and deleted with the account.
export const consents = pgTable("consents", {
  id: uuid().primaryKey().defaultRandom(),
  userId: text().notNull().references(() => user.id, { onDelete: "cascade" }),
  kind: text({ enum: ["adult", "photo"] }).notNull(),
  wording: text().notNull(),
  bookId: uuid().references(() => books.id, { onDelete: "set null" }),
  characterId: uuid().references(() => characters.id, { onDelete: "set null" }),
  createdAt,
}, (t) => [index().on(t.userId, t.kind)]);

// Page 0 is the cover; 1-10 are the story spreads.
export const pages = pgTable("pages", {
  id: uuid().primaryKey().defaultRandom(),
  bookId: uuid().notNull().references(() => books.id, { onDelete: "cascade" }),
  number: integer().notNull(),
  text: text().notNull(),
  brief: text().notNull(),
  // The words were edited by hand, so the picture description may not match.
  briefStale: boolean().notNull().default(false),
  characterIds: uuid().array().notNull().default(sql`'{}'::uuid[]`),
  selectedIllustrationId: uuid().references((): AnyPgColumn => illustrations.id, { onDelete: "set null" }),
  ...drawing,
  updatedAt,
}, (t) => [uniqueIndex().on(t.bookId, t.number)]);

export const illustrations = pgTable("illustrations", {
  id: uuid().primaryKey().defaultRandom(),
  pageId: uuid().notNull().references((): AnyPgColumn => pages.id, { onDelete: "cascade" }),
  imageKey: text().notNull(),
  note: text(),
  model: text().notNull(),
  costMicros: integer().notNull(),
  createdAt,
}, (t) => [index().on(t.pageId)]);

/* ---- Money ---- */

export type ShippingAddress = {
  name: string;
  street1: string;
  street2?: string;
  city: string;
  stateCode: string;
  postcode: string;
  phone: string;
};

// Orders outlive deleted books and accounts, so those links become null.
export const orders = pgTable("orders", {
  id: uuid().primaryKey().defaultRandom(),
  bookId: uuid().references(() => books.id, { onDelete: "set null" }),
  userId: text().references(() => user.id, { onDelete: "set null" }),
  status: orderStatus().notNull().default("awaiting_payment"),
  title: text().notNull(),
  address: jsonb().$type<ShippingAddress>().notNull(),
  shippingOption: text().notNull(),
  // What the buyer pays for the book, tax and our share included.
  bookCents: integer().notNull(),
  shippingCents: integer().notNull(),
  totalCents: integer().notNull(),
  currency: text().notNull().default("usd"),
  stripeSessionId: text().unique(),
  stripePaymentId: text(),
  // When the buyer checked the finished book and said to print it.
  approvedAt: timestamp({ withTimezone: true }),
  // When the buyer chose to have their money back. Each account can do this once.
  buyerRefundAt: timestamp({ withTimezone: true }),
  printJobId: text().unique(),
  trackingUrl: text(),
  createdAt,
  updatedAt,
}, (t) => [index().on(t.userId), index().on(t.status)]);

// Extra redraws for one book. Not paid for until paidAt is set.
export const redrawPurchases = pgTable("redraw_purchases", {
  id: uuid().primaryKey().defaultRandom(),
  bookId: uuid().references(() => books.id, { onDelete: "set null" }),
  userId: text().references(() => user.id, { onDelete: "set null" }),
  redraws: integer().notNull(),
  cents: integer().notNull(),
  stripeSessionId: text().unique(),
  paidAt: timestamp({ withTimezone: true }),
  createdAt,
}, (t) => [index().on(t.userId, t.createdAt)]);

// One row per paid AI call, in millionths of a dollar. Drives spending limits.
// A free first look also gets a row, costing nothing, since it outlives a deleted book.
export const usageEvents = pgTable("usage_events", {
  id: uuid().primaryKey().defaultRandom(),
  userId: text().references(() => user.id, { onDelete: "set null" }),
  bookId: uuid().references(() => books.id, { onDelete: "set null" }),
  kind: text().notNull(),
  model: text().notNull(),
  costMicros: integer().notNull(),
  createdAt,
}, (t) => [index().on(t.userId, t.createdAt), index().on(t.createdAt)]);
