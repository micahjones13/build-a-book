import type { bookStatus } from "@/db/schema";

export type BookStatus = (typeof bookStatus.enumValues)[number];

const next: Record<BookStatus, readonly BookStatus[]> = {
  draft: ["story_ready", "failed"],
  // Back to draft when the parent starts the story over.
  story_ready: ["approved", "draft"],
  // Words can be reopened until drawing begins.
  approved: ["illustrating", "story_ready"],
  illustrating: ["preview", "ready", "failed"],
  // The free first look. Paying has the rest drawn.
  preview: ["illustrating"],
  ready: ["illustrating"],
  // Retry whichever step failed.
  failed: ["draft", "illustrating"],
};

export function canMove(from: BookStatus, to: BookStatus) {
  return next[from].includes(to);
}
