import { expect, test } from "vitest";
import { BOOK_FORMAT, PRINT_PIXELS } from "@/lib/print/format";

test("print images cover the bleed page at 300 ppi within the image model's limits", () => {
  const needed = (BOOK_FORMAT.trimInches + 2 * BOOK_FORMAT.bleedInches) * 300;
  expect(PRINT_PIXELS).toBeGreaterThanOrEqual(needed);
  expect(PRINT_PIXELS % 16).toBe(0);
  expect(PRINT_PIXELS ** 2).toBeLessThanOrEqual(8_294_400);
});
