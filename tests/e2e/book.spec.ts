import { expect, test } from "@playwright/test";
import { Client } from "pg";
import sharp from "sharp";

const email = `e2e-${Date.now()}@example.com`;

test.afterAll(async () => {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  await db.query('delete from "user" where email = $1', [email]);
  await db.end();
});

test("a parent signs up, casts a book, edits the story and approves it", async ({ page, request }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const shot = (name: string) => page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true });

  await page.goto("/sign-up");
  await page.getByLabel("Your name").fill("Sam");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Password/).fill("a-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Check your email")).toBeVisible();

  const found = await (await request.get(`http://localhost:8025/api/v1/search?query=to:${email}`)).json();
  const mail = await (await request.get(`http://localhost:8025/api/v1/message/${found.messages[0].ID}`)).json();
  await page.goto(mail.Text.match(/http\S+/)[0]);
  await expect(page).toHaveURL(/\/library/);

  await page.getByRole("button", { name: "Start a new book" }).click();
  await expect(page.getByRole("heading", { name: /in the story/ })).toBeVisible();
  // Larger than the server's upload limit until the browser shrinks it.
  const big = await sharp({ create: { width: 2200, height: 1600, channels: 3, background: "#777", noise: { type: "gaussian", mean: 128, sigma: 40 } } }).png().toBuffer();
  expect(big.length).toBeGreaterThan(4 * 1024 * 1024);
  await page.getByLabel(/^Photo/).setInputFiles({ name: "bun.png", mimeType: "image/png", buffer: big });
  await page.getByLabel("Name").fill("Bun");
  await page.getByLabel("Who is it?").selectOption("toy");
  await page.getByLabel("Pronouns").selectOption("he/him");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Add to the cast" }).click();
  await expect(page.getByRole("heading", { name: "Bun" })).toBeVisible();
  await expect.poll(() => page.getByAltText("Photo of Bun").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1536);
  await shot("1-cast");

  await page.getByRole("link", { name: /Next/ }).click();
  await page.getByText("Under the sea").click();
  await page.getByText("4 to 6").click();
  await shot("2-setup");
  await page.getByRole("button", { name: "Write the story" }).click();
  await expect(page.getByRole("heading", { name: "Read your story" })).toBeVisible();

  const second = page.getByRole("textbox", { name: "Page 2", exact: true });
  await second.fill("Bun found a silver shell.");
  await expect(page.getByRole("button", { name: /use this story/ })).toHaveCount(0);
  await shot("3-story");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("button", { name: /use this story/ })).toBeVisible();

  const card = page.getByRole("listitem").filter({ hasText: "Ask for a change to page 4" });
  await card.locator("summary").click();
  await card.getByLabel("Ask for a change to page 4").fill("add a whale");
  await card.getByRole("button", { name: "Rewrite it" }).click();
  await expect(page.getByRole("textbox", { name: "Page 4", exact: true })).toHaveValue(/add a whale/);

  await page.reload();
  await expect(second).toHaveValue("Bun found a silver shell.");
  await page.getByRole("button", { name: /use this story/ }).click();
  await expect(page.getByText("Your story is approved")).toBeVisible();
  await shot("4-approved");

  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("link", { name: "My books" }).click();
  await expect(page.getByText("Story approved")).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Your shelf is empty")).toBeVisible();
  expect(errors).toEqual([]);
});
