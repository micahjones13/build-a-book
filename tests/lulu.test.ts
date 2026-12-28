import { createHmac } from "node:crypto";
import { expect, test } from "vitest";
import { BOOK_FORMAT, PRINT_PIXELS } from "@/lib/print/format";
import { isValidLuluSignature } from "@/lib/print/lulu";

test("accepts only bodies signed with our secret", () => {
  const body = '{"topic":"PRINT_JOB_STATUS_CHANGED"}';
  const signature = createHmac("sha256", "secret").update(body).digest("hex");
  expect(isValidLuluSignature(body, signature, "secret")).toBe(true);
  expect(isValidLuluSignature(body + " ", signature, "secret")).toBe(false);
  expect(isValidLuluSignature(body, signature, "other")).toBe(false);
  expect(isValidLuluSignature(body, "", "secret")).toBe(false);
});

test("print images cover the bleed page at 300 ppi within the image model's limits", () => {
  const needed = (BOOK_FORMAT.trimInches + 2 * BOOK_FORMAT.bleedInches) * 300;
  expect(PRINT_PIXELS).toBeGreaterThanOrEqual(needed);
  expect(PRINT_PIXELS % 16).toBe(0);
  expect(PRINT_PIXELS ** 2).toBeLessThanOrEqual(8_294_400);
});
