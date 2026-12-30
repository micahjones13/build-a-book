# Build-a-Book

Turn photos of a child and their favorite toys into an illustrated storybook that a parent can review, edit and (in demo mode) order in print.

**Status:** parents can sign up, add a cast with photos, have a story written and edited, approve each illustrated character, get a fully illustrated book to flip through and redraw page by page, download it as a PDF to read or as print-ready files, and order a printed hardcover in test mode. Hosting is next.

## Run it locally

Needs Node 22 and Docker.

```bash
nvm use
npm install
cp .env.example .env.local
npm run services      # Postgres, file storage and a mail catcher, in Docker
npm run setup         # create tables and the storage bucket
npm run dev
```

Story writing needs `ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart`. Pictures need `OPENAI_API_KEY` in `.env.local`. To work without either, set `AI_MODE=fake` there for a free canned story and placeholder pictures.

`npm run dev` starts the app at http://localhost:3200 and the background job server that draws pictures, with a dashboard at http://localhost:8288. Sign-up emails are caught at http://localhost:8025, not sent.

## Ordering

Ordering is off until you set `ORDER_MODE` in `.env.local`; `.env.example` explains the choices. It only ever runs in test mode: live Stripe keys are refused and Lulu's address is its sandbox.

1. The buyer's address goes to Lulu for live prices. The server prices the order again before taking payment, so a browser cannot change the amount.
2. The exact print files are saved with the order, then the buyer pays on Stripe's page.
3. Stripe's message to `/api/webhooks/stripe` starts printing. Each message is only a prompt: the app reads the payment's current state from Stripe, so repeated, late or out-of-order messages are harmless. A check every 15 minutes covers missed ones.
4. A background job sends the order to Lulu, first looking for a job from an earlier attempt so a book is never printed twice. If it cannot be printed, the buyer is refunded.

Lulu's prices already include the sales tax it charges us, so prices are shown tax-included and Stripe Tax is not used.

## Checks

`npm run lint`, `npm run typecheck`, `npm test` and `npm run test:e2e` (both need the Docker services; the browser test also needs `npm run build` first). Tests use canned stories and pictures and never call a paid service.

## Privacy

- Photos go only to OpenAI, never to Anthropic. Claude receives names, pronouns, notes and the story text. Claude Opus 5.6 requires 30-day data retention.
- Location and other metadata are removed from photos before they are stored.
- Original photos are deleted 30 days after upload. Deleting a book or an account deletes its photos and pictures right away.
- Orders send the delivery address and phone number to Lulu, and the email address to Stripe. Deleting an account deletes its orders.
- Pictures are served only to the signed-in owner of the book.

## Trying the outside services

- `npm run try:images -- photo.jpg Maya child bunny.jpg Bun toy` tests whether characters stay recognizable. It needs `OPENAI_API_KEY`, costs real money, and sends the photos to OpenAI. Results go to `.spike/`, which git ignores.
- `npm run try:lulu` checks the book format, cover size and price in Lulu's sandbox. It creates no print job.
