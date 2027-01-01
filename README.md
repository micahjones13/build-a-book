# Build-a-Book

Turn photos of a child and their favorite toys into an illustrated storybook that a parent can review, edit, download and (in demo mode) order in print.

**Live at [build-a-book.store](https://build-a-book.store).** Anyone can [read the sample book](https://build-a-book.store/sample). Making one costs about $0.90 in AI fees, so it needs a code.

![The home page, with the sample book's cover: Nora in a yellow raincoat holds a knitted dinosaur up to a smiling star](docs/home.webp)

1. **Add the cast.** Up to four photos of children, toys or pets, each with a name.
2. **Read the story.** Claude writes ten pages. The parent edits any of them, and nothing is drawn until they approve the words.
3. **Meet the characters.** Each photo becomes a storybook character to approve or redraw.
4. **See a first look.** The cover and two pages are drawn free, from the approved characters so they look the same throughout. Two redraws are free, and older versions are kept.
5. **Order it.** Paying, through Stripe in test mode, has the rest drawn and adds five redraws. Ten more cost $2. The parent checks every page and approves it before it goes to Lulu to print, and can download a PDF.

Built with Next.js 16, React 19, TypeScript, Tailwind, Postgres with Drizzle, Better Auth, Inngest, Claude, GPT Image, Stripe and Lulu. The sample book on the home page was drawn by this code (`npm run make:sample`).

| Read it page by page | Order a hardcover, in test mode |
|---|---|
| ![A page of the sample book: Nora and Pickle float over rooftops at night](docs/sample.webp) | ![The order page, with an address, shipping choices and a total](docs/order.webp) |

## How it fits together

```mermaid
flowchart LR
  parent([Parent]) --> app[Next.js app]
  app <--> db[(Postgres)]
  app <--> files[(Private file storage)]
  app -- "names, notes, story" --> claude[Claude]
  app -- "draw this" --> jobs[Inngest jobs]
  jobs -- "photos, scenes, no names" --> openai[GPT Image]
  jobs --> files
  jobs --> db
  app -- checkout --> stripe[Stripe]
  stripe -- "paid" --> app
  app -- "order paid" --> jobs
  jobs -- "print files, address" --> lulu[Lulu]
```

## Choices worth explaining

- **Approve the words before drawing.** Pictures are nearly all of a book's $0.90 cost, and words are quick to change.
- **One reference drawing per character.** Drawing every scene straight from a photo makes a character drift. Drawing from one approved illustration keeps them consistent, and the parent gets to correct it once.
- **The app sets the text, never the image model.** Words stay correct, editable and sharp in print.
- **Drawing runs in background jobs.** Each page is its own job, so one failure doesn't lose the rest. Drawing and saving are separate steps, so a database hiccup never pays for the same picture twice.
- **The database decides, not the message.** Payment messages can repeat, arrive late or arrive out of order. Each one only prompts the app to look up the real state, and a status can move only from the one expected.
- **Enlarged 1024px pictures for print.** Full-size drawing cost about 2.5 times as much, and side by side the difference was small.
- **Fakes for every paid service.** The whole flow, from sign-up to a shipped order, runs in tests without spending anything.
- **A code to make books.** Strangers can't spend the budget, and there are also limits per person, per month and per day. `lib/access.ts` is the one place that decides, so paying for a book could unlock it later.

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
2. The buyer pays on Stripe's page after a free first look: the cover and two pages.
3. Stripe's message to `/api/webhooks/stripe` has the remaining pages drawn. Each message is only a prompt: the app reads the payment's current state from Stripe, so repeated, late or out-of-order messages are harmless. A check every 15 minutes covers missed ones.
4. The buyer checks the finished book and approves it. Until then they can redraw pages, fix the words or take a full refund, which each account can do once without asking. The exact print files are saved with the order when they approve, so later changes can't affect them, and the PDF download opens.
5. A background job sends the order to Lulu, first looking for a job from an earlier attempt so a book is never printed twice. If it cannot be printed, the buyer is refunded.

With ordering off there is nothing to buy, so the whole book is drawn at once.

The live site runs in `rehearsal` mode: real test payments and real Lulu prices, but pretend printing, so a visitor's order reaches "Shipped" without anyone paying Lulu. `sandbox` mode has been tested end to end on the live site too. Lulu accepted the print files, and canceling the job refunded the buyer.

Lulu's prices already include the sales tax it charges us, so prices are shown tax-included and Stripe Tax is not used.

## Putting it online

See [DEPLOY.md](DEPLOY.md).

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
