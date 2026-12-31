# Putting it online

The site runs on Vercel, with Neon for the database, Cloudflare R2 for files, Inngest for background jobs and an email service. All have free plans that suit a demo; check each one's terms before selling anything.

`vercel.json` updates the database on every production build and skips preview builds, so a branch can never touch the real data.

## 1. Accounts

Do these in any order. Paste the values straight into Vercel (step 2), not into a file in the repo.

1. **Neon:** create a project. Copy the pooled address as `DATABASE_URL` and the direct address as `DATABASE_URL_UNPOOLED`.
2. **Cloudflare R2:** create a private bucket and leave public access off. Create an API token with *Object Read & Write* for that bucket only.
   `S3_ENDPOINT` is `https://<account id>.r2.cloudflarestorage.com`, `S3_REGION` is `auto`, and `S3_BUCKET` is the bucket's name.
3. **Email:** any SMTP service, such as Resend. To email other people you need a domain you own, verified with the service.
   For Resend, `SMTP_URL` is `smtps://resend:<API key>@smtp.resend.com:465`. `EMAIL_FROM` is an address on your domain.
4. **Anthropic:** create an API key and set a monthly spend limit in the Console.
5. **OpenAI:** create a separate project and key for the live site, with its own budget.
6. **Stripe:** in the sandbox, create a restricted key with write access to *Checkout Sessions* and *Charges and Refunds*. It starts with `rk_test_`; live keys are refused.
7. **Lulu:** the same sandbox keys as on your computer.

## 2. Vercel

1. Import the GitHub repo, with `main` as the production branch.
2. Before the first build, add these for **Production** only:

| Name | Value |
|---|---|
| `APP_URL` | the site's address, with `https://` and no slash at the end |
| `BETTER_AUTH_SECRET` | a new one: `openssl rand -base64 32` |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | from Neon |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | from R2 |
| `SMTP_URL`, `EMAIL_FROM` | from the email service |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | the live site's own keys |
| `BOOK_CODE` | the code that lets someone make a book, 8 characters or more |
| `ALERT_EMAIL` | optional: your address, to hear about failed drawings, orders and pages |
| `SITE_DAILY_USD` | `5` |
| `ORDER_MODE` | `off` for now |

Leave out `INNGEST_DEV` and `AI_MODE`.

3. Install Inngest's Vercel integration. It adds its own two keys. It can't find the jobs by itself, because it uses each deploy's own address, which Vercel keeps private. `.github/workflows/sync-jobs.yml` does that after each deploy instead; change the address in it to your site's.
4. Deploy, then check that Inngest lists the app's functions.

## 3. Turn on ordering

1. In Stripe's sandbox, add a webhook to `https://<your site>/api/webhooks/stripe` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and `checkout.session.expired`.
2. Add `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `LULU_CLIENT_KEY` and `LULU_CLIENT_SECRET`, and change `ORDER_MODE` to `sandbox` to test with Lulu, or `rehearsal` for a public demo.
3. Redeploy. New settings only apply to new deploys.

## 4. Check it

- Sign up with a different address from the one your email service knows you by, and confirm the message arrives.
- Enter the book code and make one book. This costs about $0.90.
- Order it with card `4242 4242 4242 4242`. In `sandbox` mode, look in Lulu's sandbox for one print job whose files passed its checks. It stays unpaid there; cancel it to see the buyer refunded.
- For a public demo, switch to `rehearsal` afterwards. Sandbox orders wait for you to pay Lulu, and an account can't be deleted while its order is open.

To stop all AI spending at once, set `AI_ENABLED` to `off` and redeploy.
