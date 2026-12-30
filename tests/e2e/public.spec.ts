import { expect, test } from "@playwright/test";

test("a visitor can read the sample without an account", async ({ page }, info) => {
  const failed: string[] = [];
  page.on("response", (r) => { if (r.status() >= 400) failed.push(r.url()); });
  await page.goto("/");
  // Pictures further down load as they are reached.
  for (const picture of await page.locator("main img").all()) {
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(300);
  }
  await page.screenshot({ path: info.outputPath("home.png"), fullPage: true });
  await page.getByRole("link", { name: "Read the sample", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Read a sample book" })).toBeVisible();
  for (let i = 1; i <= 10; i++) {
    await page.getByRole("button", { name: "Next page" }).click();
    const picture = page.getByRole("img", { name: `Illustration for page ${i}` });
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(500);
  }
  await page.screenshot({ path: info.outputPath("sample.png"), fullPage: true });
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { name: "What happens to your photos" })).toBeVisible();
  expect(failed).toEqual([]);
});

test("the home page fits a phone", async ({ page }, info) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.screenshot({ path: info.outputPath("phone.png"), fullPage: true });
});
