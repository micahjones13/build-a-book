import "server-only";
import { and, eq, isNotNull, lt } from "drizzle-orm";
import { db } from "@/db";
import { characters } from "@/db/schema";
import { deleteFiles } from "@/lib/storage";

export const PHOTO_DAYS = 30;

/** Original photos are deleted after 30 days. The drawings stay. */
export async function deleteOldPhotos(now = new Date()) {
  const cutoff = new Date(now.getTime() - PHOTO_DAYS * 24 * 60 * 60 * 1000);
  const old = await db.select({ id: characters.id, key: characters.photoKey }).from(characters)
    .where(and(isNotNull(characters.photoKey), lt(characters.photoUploadedAt, cutoff)));
  for (const { id, key } of old) {
    await deleteFiles([key!]);
    await db.update(characters).set({ photoKey: null }).where(eq(characters.id, id));
  }
  return { deleted: old.length };
}
