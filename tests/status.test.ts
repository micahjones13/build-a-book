import { expect, test } from "vitest";
import { canMove } from "@/lib/books/status";

test("pictures cannot start until the words are approved", () => {
  expect(canMove("draft", "illustrating")).toBe(false);
  expect(canMove("story_ready", "illustrating")).toBe(false);
  expect(canMove("approved", "illustrating")).toBe(true);
});

test("the free first look leads only to drawing the rest", () => {
  expect(canMove("illustrating", "preview")).toBe(true);
  expect(canMove("preview", "illustrating")).toBe(true);
  expect(canMove("preview", "ready")).toBe(false);
});

test("a failed book can be retried but not skipped to ready", () => {
  expect(canMove("failed", "illustrating")).toBe(true);
  expect(canMove("failed", "ready")).toBe(false);
});
