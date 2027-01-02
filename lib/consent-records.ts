import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { consents } from "@/db/schema";
import { ADULT_CONSENT } from "./consent";
import { UserError } from "./errors";

/** Whether this person has said they're an adult. Older accounts are asked before their next book. */
export const isAdult = async (userId: string) => (await db.$count(consents, and(eq(consents.userId, userId), eq(consents.kind, "adult")))) > 0;

export async function confirmAdult(userId: string, agreed: unknown) {
  if (agreed !== ADULT_CONSENT) throw new UserError("Please tick the box to confirm that you're 18 or older.");
  if (!(await isAdult(userId))) await db.insert(consents).values({ userId, kind: "adult", wording: ADULT_CONSENT });
}

export async function assertAdult(userId: string) {
  if (!(await isAdult(userId))) throw new UserError("Please confirm that you're 18 or older first, on the My books page.");
}
