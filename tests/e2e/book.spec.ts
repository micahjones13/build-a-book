import { expect, test, type APIRequestContext } from "@playwright/test";
import { Client } from "pg";
import sharp from "sharp";
import Stripe from "stripe";

const email = `e2e-${Date.now()}@example.com`;

/** Opens the newest email to an address and returns its link. */
async function emailedLink(request: APIRequestContext, subject: string) {
  let id = "";
  await expect.poll(async () => {
    const { messages } = await (await request.get(`http://localhost:8025/api/v1/search?query=to:${email}`)).json();
    return (id = messages.find((m: { Subject: string }) => m.Subject.includes(subject))?.ID ?? "");
  }).not.toBe("");
  const mail = await (await request.get(`http://localhost:8025/api/v1/message/${id}`)).json();
  return mail.Text.match(/http\S+/)[0] as string;
}

test.afterAll(async () => {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  await db.query('delete from orders using "user" where orders.user_id = "user".id and "user".email = $1', [email]);
  await db.query('delete from "user" where email = $1', [email]);
  await db.end();
});

test("a parent signs up, casts a book, edits the story, sees it drawn and deletes the account", async ({ page, browser, request }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const shot = (name: string) => page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true });

  // The server insists on the box too, not just the page.
  const unticked = await request.post("/api/auth/sign-up/email", { data: { name: "Kid", email: `kid-${email}`, password: "a-long-password" }, headers: { origin: new URL(info.project.use.baseURL!).origin } });
  expect(unticked.status()).toBe(400);
  expect(await unticked.text()).toContain("18 or older");

  await page.goto("/sign-up");
  await page.getByLabel("Your name").fill("Sam");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Password/).fill("a-long-password");
  await page.getByRole("checkbox", { name: /18 or older/ }).check();
  await shot("0-sign-up");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Check your email")).toBeVisible();

  await page.goto(await emailedLink(request, "Confirm your email"));
  await expect(page).toHaveURL(/\/library/);

  // Accounts from before we asked, or made with Google, are asked here instead.
  await expect(page.getByRole("button", { name: "Start a new book" })).toBeVisible();
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const forgotten = await db.query('delete from consents using "user" where consents.user_id = "user".id and "user".email = $1', [email]);
  await db.end();
  expect(forgotten.rowCount).toBe(1); // saved at sign-up
  await page.reload();
  await expect(page.getByRole("heading", { name: "One thing before you start" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start a new book" })).toHaveCount(0);
  await shot("0-older-account");
  await page.getByRole("checkbox", { name: /18 or older/ }).check();
  await page.getByRole("button", { name: "Continue" }).click();

  await page.getByRole("button", { name: "Start a new book" }).click();
  await expect(page.getByRole("heading", { name: /in the story/ })).toBeVisible();
  // Larger than the server's upload limit until the browser shrinks it.
  const big = await sharp({ create: { width: 2200, height: 1600, channels: 3, background: "#777", noise: { type: "gaussian", mean: 128, sigma: 40 } } }).png().toBuffer();
  expect(big.length).toBeGreaterThan(4 * 1024 * 1024);
  await page.getByLabel(/^Photo/).setInputFiles({ name: "bun.png", mimeType: "image/png", buffer: big });
  await page.getByLabel("Name").fill("Bun");
  await page.getByLabel("Who is it?").selectOption("toy");
  await page.getByLabel("Pronouns").selectOption("he/him");
  await page.getByRole("checkbox", { name: /nobody can be recognized/ }).check();
  await shot("1-consent");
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
  await expect(page.getByRole("heading", { name: "Meet the characters" })).toBeVisible();

  await page.getByRole("button", { name: "Draw my characters" }).click();
  await expect(page.getByRole("button", { name: "That's Bun!" })).toBeVisible({ timeout: 15_000 });
  await shot("4-characters");
  await page.getByRole("button", { name: "That's Bun!" }).click();
  await page.getByRole("button", { name: "Draw the cover and first two pages" }).click();
  await expect(page.getByRole("heading", { name: "Here’s your first look" })).toBeVisible({ timeout: 25_000 });

  // Next keeps earlier steps hidden in the page, so look inside the book only.
  const book = page.getByRole("region", { name: "Book preview" });
  await book.getByRole("button", { name: "Next page" }).click();
  await book.getByRole("button", { name: "Next page" }).click();
  await expect(book.getByText("Bun found a silver shell.")).toBeVisible();
  const picture = book.getByAltText("Illustration for page 2", { exact: true });
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1024);
  const first = await picture.getAttribute("src");
  await book.getByLabel(/What should change/).fill("add a crab");
  await book.getByRole("button", { name: /Redraw/ }).click();
  await expect(book.getByRole("button", { name: /Version 2/ })).toBeVisible({ timeout: 15_000 });
  await expect(picture).not.toHaveAttribute("src", first!);
  await shot("5-book");
  await book.getByRole("button", { name: /Version 1/ }).click();
  await expect(picture).toHaveAttribute("src", first!);

  // Use the last free redraw, then buy more. The pretend payment page sends the buyer straight back.
  await book.getByRole("button", { name: "Redraw (1 left)" }).click();
  await expect(book.getByRole("button", { name: /Version 3/ })).toBeVisible({ timeout: 15_000 });
  await shot("5b-no-redraws");
  await book.getByRole("button", { name: "Buy 10 redraws for $2" }).click();
  await expect(book.getByRole("button", { name: "Redraw (10 left)" })).toBeVisible({ timeout: 15_000 });
  await book.getByRole("button", { name: "Next page" }).click();
  await book.getByRole("button", { name: "Next page" }).click();

  await book.getByRole("button", { name: "Next page" }).click();
  await expect(book.getByText("We’ll draw this page when you order the book.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Download/ })).toHaveCount(0);

  await page.getByRole("link", { name: "Order my book" }).click();
  await page.getByLabel("Full name").fill("Sam Reader");
  await page.getByLabel("Street address").fill("1 Main St");
  await page.getByLabel("City").fill("Albany");
  await page.getByLabel("State").selectOption("NY");
  await page.getByLabel("ZIP code").fill("12207");
  await page.getByLabel(/Phone/).fill("518-555-0100");
  await page.getByRole("button", { name: "See prices" }).click();
  await page.getByText("Overnight").click();
  await expect(page.getByRole("button", { name: "Continue to payment, $65.79" })).toBeVisible();
  await page.getByText("Standard mail").click();
  await shot("6-order");
  await page.getByRole("button", { name: "Continue to payment, $33.95" }).click();
  await expect(page.getByRole("heading", { name: "Waiting for payment" })).toBeVisible({ timeout: 20_000 });

  // The real payment page is Stripe's, so stand in for the message it sends.
  const orderId = page.url().split("/").pop()!;
  const payload = JSON.stringify({ id: "evt_1", object: "event", type: "checkout.session.completed", data: { object: { id: `fake_${orderId}_3395` } } });
  const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_test" });
  expect((await request.post("/api/webhooks/stripe", { data: payload, headers: { "stripe-signature": signature, "content-type": "application/json" } })).status()).toBe(200);
  // Paying has the rest drawn. Nothing prints until the parent approves the finished book.
  await expect(page.getByRole("heading", { name: "Ready to check" })).toBeVisible({ timeout: 25_000 });
  await shot("7-paid");
  await page.getByRole("link", { name: "Check my book" }).click();
  await expect(page.getByRole("heading", { name: "Your book is ready" })).toBeVisible();
  await emailedLink(request, "ready to check");
  // The book is still open at page 3, where it was left.
  await expect(page.getByRole("button", { name: /Download/ })).toHaveCount(0); // not until it's approved
  await expect(page.getByRole("button", { name: "Get a full refund" })).toBeVisible();
  await book.getByRole("button", { name: "Next page" }).click();
  await book.getByLabel("Change the words on page 4").fill("Bun woke up early.");
  await book.getByRole("button", { name: "Save the words" }).click();
  await expect(book.getByRole("button", { name: "Save the words" })).toHaveCount(0);
  await expect(book.getByRole("paragraph").filter({ hasText: "Bun woke up early." })).toBeVisible();
  await shot("8-approve");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Print my book" }).click();
  await expect(page.getByRole("heading", { name: "At the printer" })).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(2_100); // the pretend printer needs two seconds
  await page.getByRole("button", { name: "Check for news" }).click();
  await expect(page.getByRole("heading", { name: "Shipped" })).toBeVisible();
  await shot("9-shipped");
  await emailedLink(request, "Your book has shipped");

  // Approving opened the download.
  await page.getByRole("link", { name: "My books" }).click();
  await page.getByRole("link", { name: "Bun's Big Day" }).click();
  const downloading = page.waitForEvent("download", { timeout: 20_000 });
  await page.getByRole("button", { name: "Download my book (PDF)" }).click();
  expect((await downloading).suggestedFilename()).toMatch(/^[a-z0-9-]+\.pdf$/);
  await page.getByText("Files for a print shop").click();
  const cover = page.waitForEvent("download", { timeout: 20_000 });
  await page.getByRole("button", { name: "Cover", exact: true }).click();
  expect((await cover).suggestedFilename()).toMatch(/-cover\.pdf$/);

  // Private pictures are private: a visitor without the session gets nothing.
  const visitor = await browser.newContext();
  expect((await visitor.request.get(new URL(first!, page.url()).href)).status()).toBe(404);
  await visitor.close();

  // Change the password through the emailed link, then delete the account.
  await page.getByRole("link", { name: "My books" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send the link" }).click();
  await page.goto(await emailedLink(request, "Reset your"));
  await page.getByLabel(/New password/).fill("another-long-password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("another-long-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/library/);
  await page.getByRole("link", { name: "Account", exact: true }).click();
  await page.getByRole("button", { name: "Delete my account" }).click();
  await page.goto(await emailedLink(request, "Confirm deleting"));
  await page.goto("/library");
  await expect(page).toHaveURL(/\/sign-in/);
  expect(errors).toEqual([]);
});
